import { Effect, Layer } from "effect";
import { and, eq, sql } from "drizzle-orm";
import { DatabaseService } from "@/db/db.service.js";
import { budgets } from "@/db/schema/budgets.js";
import { accounts } from "@/db/schema/accounts.js";
import { DatabaseError } from "@/shared/errors.js";
import {
  BudgetRepository,
  type BudgetHistoryRow,
  type BudgetSummary,
} from "./budgets.repository.js";

// The window is the calendar period (Europe/Madrid) containing `month`; no period means every date.
// List and history share these so progress and its history can never disagree.
const unit = sql`CASE b.period WHEN 'monthly' THEN 'month' WHEN 'quarterly' THEN 'quarter' ELSE 'year' END`;
const length = sql`CASE b.period WHEN 'monthly' THEN interval '1 month' WHEN 'quarterly' THEN interval '3 months' ELSE interval '1 year' END`;
const periodStart = (month: string) =>
  sql`date_trunc(${unit}, ${month + "-01"}::date::timestamp)`;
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
      list: (user, { month, accountId, direction, id }) =>
        run(async () => {
          const start = periodStart(month);
          const rows = await db.execute<BudgetSummary>(sql`SELECT b.*,
    CASE WHEN b.period IS NOT NULL THEN (${start})::date::text END AS period_start,
    CASE WHEN b.period IS NOT NULL THEN (${start} + ${length} - interval '1 day')::date::text END AS period_end,
    COALESCE(SUM(v.amount) FILTER (WHERE v.state = 'Completed'), 0)::text AS net,
    COALESCE(SUM(v.amount) FILTER (WHERE v.state = 'Pending'), 0)::text AS pending_net
    FROM budgets b
    LEFT JOIN LATERAL (
     SELECT ${signedAmount} AS amount, s.state
     FROM transactions_splits s
     JOIN transactions t ON t.id = s.transaction_id AND t.user_id = b.user_id
     JOIN accounts a ON a.id = s.account_id AND a.user_id = b.user_id
     WHERE s.budget_id = b.id ${accountId ? sql`AND a.id = ${accountId}` : sql``}
      AND (b.period IS NULL OR (
       t.created_at >= (${start} AT TIME ZONE 'Europe/Madrid')
       AND t.created_at < ((${start} + ${length}) AT TIME ZONE 'Europe/Madrid')))
    ) v ON true
    WHERE b.user_id = ${user} ${id ? sql`AND b.id = ${id}` : sql``}
     ${direction ? sql`AND b.direction = ${direction}` : sql``}
    GROUP BY b.id ORDER BY b.created_at DESC, b.id DESC`);
          return [...rows].map((r) => ({
            ...r,
            created_at: new Date(r.created_at),
            updated_at: new Date(r.updated_at),
          }));
        }),
      history: (user, { id, month, periods }) =>
        run(async () => {
          const rows = await db.execute<BudgetHistoryRow>(sql`WITH w AS (
     SELECT b.id, b.user_id, b.period, ${periodStart(month)} AS s, ${length} AS len
     FROM budgets b WHERE b.id = ${id} AND b.user_id = ${user}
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
    FROM w JOIN lines l ON w.period IS NULL OR (l.at >= w.s AND l.at < w.s + w.len)
    GROUP BY 1, 2
    UNION ALL
    SELECT 'previous', p::date::text, (p + w.len - interval '1 day')::date::text,
     COALESCE(SUM(l.amount), 0)::text
    FROM w
    CROSS JOIN LATERAL generate_series(w.s - ${periods}::int * w.len, w.s - w.len, w.len) p
    LEFT JOIN lines l ON l.at >= p AND l.at < p + w.len
    WHERE w.period IS NOT NULL
    GROUP BY p, w.len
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
