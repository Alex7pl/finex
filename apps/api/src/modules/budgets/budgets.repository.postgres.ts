import { Effect, Layer } from "effect";
import { and, eq, isNotNull, sql } from "drizzle-orm";
import { DatabaseService } from "@/db/db.service.js";
import { budgets } from "@/db/schema/budgets.js";
import { accounts } from "@/db/schema/accounts.js";
import { DatabaseError } from "@/shared/errors.js";
import {
  BudgetRepository,
  type BudgetHistoryRow,
  type BudgetSummary,
} from "./budgets.repository.js";

// The period (Europe/Madrid days) containing `date`, counted in whole months from the anchor of
// the budget; without a period everything here is NULL. Always added to the anchor, never to the
// previous period, so one that starts on the 31st comes back to it after a shorter month.
// List and history share this so progress and its history can never disagree.
const periodWindow = (date: string) => sql`LATERAL (
     SELECT len, n, b.period_anchor + n * len AS s, b.period_anchor + (n + 1) * len AS e
     FROM (
      SELECT months * interval '1 month' AS len,
       floor((m - CASE WHEN b.period_anchor + m * interval '1 month' > day THEN 1 ELSE 0 END) / months::numeric)::int AS n
      FROM (
       SELECT ${date}::date AS day,
        CASE b.period WHEN 'monthly' THEN 1 WHEN 'quarterly' THEN 3 WHEN 'yearly' THEN 12 END AS months,
        ((extract(year FROM ${date}::date) - extract(year FROM b.period_anchor)) * 12
         + extract(month FROM ${date}::date) - extract(month FROM b.period_anchor))::int AS m
      ) distance
     ) counted
    )`;
/** Expenses negative, income and transfers positive. */
const signedAmount = sql`CASE WHEN t.type = 'expense' THEN -abs(s.amount) ELSE abs(s.amount) END`;
export const BudgetRepositoryPostgresLayer = Layer.effect(
  BudgetRepository,
  Effect.gen(function* () {
    const db = yield* DatabaseService;
    const run = <A>(task: () => Promise<A>) =>
      Effect.tryPromise({
        try: task,
        catch: (cause) =>
          new DatabaseError({
            message: "Budget database operation failed",
            cause,
          }),
      });
    return BudgetRepository.of({
      list: (user, { date, accountId, direction, id }) =>
        run(async () => {
          const rows = await db.execute<BudgetSummary>(sql`SELECT b.*,
    w.s::date::text AS period_start,
    (w.e - interval '1 day')::date::text AS period_end,
    COALESCE(SUM(v.amount) FILTER (WHERE v.state = 'Completed'), 0)::text AS net,
    COALESCE(SUM(v.amount) FILTER (WHERE v.state = 'Pending'), 0)::text AS pending_net
    FROM budgets b
    CROSS JOIN ${periodWindow(date)} w
    LEFT JOIN LATERAL (
     SELECT ${signedAmount} AS amount, s.state
     FROM transactions_splits s
     JOIN transactions t ON t.id = s.transaction_id AND t.user_id = b.user_id
     JOIN accounts a ON a.id = s.account_id AND a.user_id = b.user_id
     WHERE s.budget_id = b.id ${accountId ? sql`AND a.id = ${accountId}` : sql``}
      AND (b.period IS NULL OR (
       t.created_at >= (w.s AT TIME ZONE 'Europe/Madrid')
       AND t.created_at < (w.e AT TIME ZONE 'Europe/Madrid')))
    ) v ON true
    WHERE b.user_id = ${user} ${id ? sql`AND b.id = ${id}` : sql``}
     ${direction ? sql`AND b.direction = ${direction}` : sql``}
    GROUP BY b.id, w.s, w.e ORDER BY b.created_at DESC, b.id DESC`);
          return [...rows].map((r) => ({
            ...r,
            created_at: new Date(r.created_at),
            updated_at: new Date(r.updated_at),
          }));
        }),
      history: (user, { id, date, periods }) =>
        run(async () => {
          const rows = await db.execute<BudgetHistoryRow>(sql`WITH w AS (
     SELECT b.id, b.user_id, b.period, b.period_anchor, p.*
     FROM budgets b CROSS JOIN ${periodWindow(date)} p WHERE b.id = ${id} AND b.user_id = ${user}
    ), lines AS (
     SELECT t.created_at AT TIME ZONE 'Europe/Madrid' AS at, ${signedAmount} AS amount
     FROM w
     JOIN transactions_splits s ON s.budget_id = w.id AND s.state = 'Completed'
     JOIN transactions t ON t.id = s.transaction_id AND t.user_id = w.user_id
     JOIN accounts a ON a.id = s.account_id AND a.user_id = w.user_id
    )
    SELECT 'point' AS kind,
     to_char(l.at, CASE WHEN w.period IS NULL THEN 'YYYY-MM' ELSE 'YYYY-MM-DD' END) AS start,
     NULL AS "end", SUM(l.amount)::text AS amount
    FROM w JOIN lines l ON w.period IS NULL OR (l.at >= w.s AND l.at < w.e)
    GROUP BY 1, 2
    UNION ALL
    SELECT 'previous', p.s::date::text, (p.e - interval '1 day')::date::text,
     COALESCE(SUM(l.amount), 0)::text
    FROM w
    CROSS JOIN LATERAL (
     SELECT w.period_anchor + i * w.len AS s, w.period_anchor + (i + 1) * w.len AS e
     FROM generate_series(w.n - ${periods}::int, w.n - 1) i
    ) p
    LEFT JOIN lines l ON l.at >= p.s AND l.at < p.e
    WHERE w.period IS NOT NULL
    GROUP BY p.s, p.e
    ORDER BY 1, 2`);
          return [...rows];
        }),
      create: (user, data) =>
        run(
          async () =>
            (
              await db
                .insert(budgets)
                .values({ ...data, user_id: user })
                .returning()
            )[0]!,
        ),
      update: (user, id, data) =>
        run(
          async () =>
            (
              await db
                .update(budgets)
                .set({ ...data, updated_at: new Date() })
                .where(and(eq(budgets.id, id), eq(budgets.user_id, user)))
                .returning()
            )[0] ?? null,
        ),
      resetAll: (user, date) =>
        run(
          async () =>
            (
              await db
                .update(budgets)
                .set({ period_anchor: date, updated_at: new Date() })
                .where(
                  and(
                    eq(budgets.user_id, user),
                    eq(budgets.direction, "spending"),
                    isNotNull(budgets.period),
                  ),
                )
                .returning({ id: budgets.id })
            ).length,
        ),
      delete: (user, id) =>
        run(
          async () =>
            (
              await db
                .delete(budgets)
                .where(and(eq(budgets.id, id), eq(budgets.user_id, user)))
                .returning({ id: budgets.id })
            ).length > 0,
        ),
      ownsAccount: (user, id) =>
        run(
          async () =>
            (
              await db
                .select({ id: accounts.id })
                .from(accounts)
                .where(and(eq(accounts.id, id), eq(accounts.user_id, user)))
            ).length > 0,
        ),
    });
  }),
);
