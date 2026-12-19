import { Effect, Layer } from "effect";
import { and, eq, sql } from "drizzle-orm";
import { DatabaseService } from "@/db/db.service.js";
import { budgets } from "@/db/schema/budgets.js";
import { accounts } from "@/db/schema/accounts.js";
import { DatabaseError } from "@/shared/errors.js";
import { BudgetRepository, type BudgetSummary } from "./budgets.repository.js";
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
          // The window is the calendar period (Europe/Madrid) containing `month`; no period means every date.
          const unit = sql`CASE b.period WHEN 'monthly' THEN 'month' WHEN 'quarterly' THEN 'quarter' ELSE 'year' END`;
          const start = sql`date_trunc(${unit}, ${month + "-01"}::date::timestamp)`;
          const length = sql`CASE b.period WHEN 'monthly' THEN interval '1 month' WHEN 'quarterly' THEN interval '3 months' ELSE interval '1 year' END`;
          const rows = await db.execute<BudgetSummary>(sql`SELECT b.*,
    COALESCE(SUM(v.amount) FILTER (WHERE v.state = 'Completed'), 0)::text AS net,
    COALESCE(SUM(v.amount) FILTER (WHERE v.state = 'Pending'), 0)::text AS pending_net
    FROM budgets b
    LEFT JOIN LATERAL (
     SELECT CASE WHEN t.type = 'expense' THEN -abs(s.amount) ELSE abs(s.amount) END AS amount, s.state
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
