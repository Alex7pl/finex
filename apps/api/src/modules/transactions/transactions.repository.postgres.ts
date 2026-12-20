import { DatabaseService } from "@/db/db.service.js";
import { DatabaseError } from "@/shared/errors.js";
import type { TransactionDetail, TransactionFilters, TransactionList } from "@finex/shared/transactions/transactions.schema.js";
import { sql, type SQL } from "drizzle-orm";
import { Effect, Layer } from "effect";
import { ledgerEffects } from "../accounts/accounts.repository.postgres.js";
import { TransactionRepository } from "./transactions.repository.js";

// Ownership is checked for the transaction and every referenced account. Invalid
// cross-user associations must never expose account names, IDs or split amounts.
function visibleTransactions(userId: string) {
  return sql`
    SELECT t.*,
      CASE WHEN t.type = 'transfer' THEN 'transfer'
        WHEN t.type = 'income' THEN 'income'
        ELSE 'expense' END AS kind,
      CASE WHEN EXISTS (SELECT 1 FROM transactions_splits s WHERE s.transaction_id = t.id AND s.state = 'Pending')
        THEN CASE WHEN EXISTS (SELECT 1 FROM transactions_splits s WHERE s.transaction_id = t.id AND s.state = 'Completed')
          THEN 'Mixed' ELSE 'Pending' END
        WHEN EXISTS (SELECT 1 FROM transactions_splits s WHERE s.transaction_id = t.id) THEN 'Completed'
        ELSE 'Pending' END AS state,
      (t.type = 'transfer' AND t."from" IS NOT NULL
        AND EXISTS (SELECT 1 FROM transactions_splits s WHERE s.transaction_id = t.id)
        AND NOT EXISTS (SELECT 1 FROM transactions_splits s WHERE s.transaction_id = t.id AND s.account_id = t."from")
      ) AS is_internal_transfer
    FROM transactions t
    WHERE t.user_id = ${userId}
      AND (t."from" IS NULL OR EXISTS (SELECT 1 FROM accounts a WHERE a.id = t."from" AND a.user_id = ${userId}))
      AND NOT EXISTS (
        SELECT 1 FROM transactions_splits s
        JOIN accounts a ON a.id = s.account_id
        WHERE s.transaction_id = t.id AND a.user_id <> ${userId}
      )
  `;
}

const accountJson = (alias: SQL) => sql`jsonb_build_object(
  'id', ${alias}.id, 'name', ${alias}.name, 'color', ${alias}.color)`;
const dto = sql`jsonb_build_object(
  'id', t.id, 'type', t.type, 'kind', t.kind,
  'category_id', (SELECT c.id FROM categories c WHERE c.id = t.category_id AND c.user_id = t.user_id),
  'category', (SELECT jsonb_build_object('id', c.id, 'name', c.name, 'kind', c.kind, 'emoji', c.emoji, 'color', c.color,
    'created_at', to_char(c.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
    'updated_at', to_char(c.updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))
    FROM categories c WHERE c.id = t.category_id AND c.user_id = t.user_id),
  'description', t.description, 'amount', t.amount::text, 'interest_amount', t.interest_amount::text,
  'created_at', to_char(t.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'updated_at', to_char(t.updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'debt_id', t.debt_id, 'income_id', t.income_id,
  'source', COALESCE(
    (SELECT jsonb_build_object('kind', 'debt', 'id', d.id, 'name', d.name) FROM debts d WHERE d.id = t.debt_id AND d.user_id = t.user_id),
    (SELECT jsonb_build_object('kind', 'income', 'id', i.id, 'name', i.name) FROM incomes i WHERE i.id = t.income_id AND i.user_id = t.user_id)),
  'state', t.state,
  'is_internal_transfer', t.is_internal_transfer,
  'from_account', (SELECT ${accountJson(sql`a`)} FROM accounts a WHERE a.id = t."from"),
  'splits', COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'id', s.id, 'account', ${accountJson(sql`a`)}, 'amount', s.amount::text, 'state', s.state,
      'budget', (SELECT jsonb_build_object('id', b.id, 'name', b.name, 'direction', b.direction)
        FROM budgets b WHERE b.id = s.budget_id AND b.user_id = t.user_id)
    ) ORDER BY s.id)
    FROM transactions_splits s JOIN accounts a ON a.id = s.account_id
    WHERE s.transaction_id = t.id
  ), '[]'::jsonb)
)`;

const money = (value: SQL) => sql`COALESCE(${value}, 0)::numeric(14,2)::text`;
// Balance of every affected account (origin included) right before and after the movement.
const detail = sql`${dto} || jsonb_build_object('effects', COALESCE((
  SELECT jsonb_agg(jsonb_build_object('account', ${accountJson(sql`a`)},
    'before', ${money(sql`x.before`)}, 'after', ${money(sql`x.before + x.delta`)}, 'pending', ${money(sql`x.pending`)}
  ) ORDER BY a.name, a.id)
  FROM (
    SELECT e.account_id,
      COALESCE((SELECT sum(p.amount) FROM effects p WHERE p.account_id = e.account_id AND p.state = 'Completed'
        AND (p.period, p.transaction_id) < (t.created_at, t.id)), 0) AS before,
      COALESCE(sum(e.amount) FILTER (WHERE e.state = 'Completed'), 0) AS delta,
      COALESCE(sum(abs(e.amount)) FILTER (WHERE e.state = 'Pending'), 0) AS pending
    FROM effects e WHERE e.transaction_id = t.id GROUP BY e.account_id
  ) x JOIN accounts a ON a.id = x.account_id
), '[]'::jsonb))`;
const readDetail = (userId: string, id: string) => sql`
  WITH visible AS (${visibleTransactions(userId)}), effects AS (${ledgerEffects})
  SELECT ${detail} AS dto FROM visible t WHERE t.id = ${id}::uuid`;
// Case- and accent-insensitive match; the pattern is already escaped for LIKE.
const matches = (column: SQL, pattern: string) => sql`unaccent(${column}) ILIKE unaccent(${pattern}) ESCAPE '\\'`;

function conditions(filters: TransactionFilters) {
  const parts: SQL[] = [sql`true`];
  if (filters.accountIds.length) {
    const ids = sql.join(filters.accountIds.map((id) => sql`${id}::uuid`), sql`, `);
    parts.push(sql`(t."from" IN (${ids}) OR EXISTS (
      SELECT 1 FROM transactions_splits s WHERE s.transaction_id = t.id AND s.account_id IN (${ids})
    ))`);
  }
  if (filters.categoryIds.length) parts.push(sql`EXISTS (SELECT 1 FROM categories c
    WHERE c.id = t.category_id AND c.user_id = t.user_id
      AND c.id IN (${sql.join(filters.categoryIds.map((id) => sql`${id}::uuid`), sql`, `)}))`);
  if (filters.uncategorized !== undefined) parts.push(filters.uncategorized
    ? sql`NOT EXISTS (SELECT 1 FROM categories c WHERE c.id = t.category_id AND c.user_id = t.user_id)`
    : sql`EXISTS (SELECT 1 FROM categories c WHERE c.id = t.category_id AND c.user_id = t.user_id)`);
  if (filters.types.length) parts.push(sql`t.type IN (${sql.join(filters.types.map((type) => sql`${type}`), sql`, `)})`);
  if (filters.kind) parts.push(sql`t.kind = ${filters.kind}`);
  if (filters.states.length) parts.push(sql`t.state IN (${sql.join(filters.states.map((state) => sql`${state}`), sql`, `)})`);
  if (filters.budgetId) parts.push(sql`EXISTS (SELECT 1 FROM transactions_splits s JOIN budgets b ON b.id = s.budget_id
    WHERE s.transaction_id = t.id AND b.id = ${filters.budgetId}::uuid AND b.user_id = t.user_id)`);
  if (filters.search) {
    const pattern = `%${filters.search.replace(/[\\%_]/g, "\\$&")}%`;
    // The concept or the name of anything the movement touches: accounts, category, budgets and source.
    parts.push(sql`(${matches(sql`t.description`, pattern)}
      OR EXISTS (SELECT 1 FROM accounts a WHERE ${matches(sql`a.name`, pattern)} AND (a.id = t."from"
        OR a.id IN (SELECT s.account_id FROM transactions_splits s WHERE s.transaction_id = t.id)))
      OR EXISTS (SELECT 1 FROM categories c WHERE c.id = t.category_id AND c.user_id = t.user_id AND ${matches(sql`c.name`, pattern)})
      OR EXISTS (SELECT 1 FROM transactions_splits s JOIN budgets b ON b.id = s.budget_id
        WHERE s.transaction_id = t.id AND b.user_id = t.user_id AND ${matches(sql`b.name`, pattern)})
      OR EXISTS (SELECT 1 FROM debts d WHERE d.id = t.debt_id AND d.user_id = t.user_id AND ${matches(sql`d.name`, pattern)})
      OR EXISTS (SELECT 1 FROM incomes i WHERE i.id = t.income_id AND i.user_id = t.user_id AND ${matches(sql`i.name`, pattern)}))`);
  }
  if (filters.dateFrom) parts.push(sql`t.created_at >= ${new Date(filters.dateFrom).toISOString()}::timestamptz`);
  if (filters.dateTo) {
    const dateOnly = filters.dateTo.length === 10;
    const end = new Date(Date.parse(filters.dateTo) + (dateOnly ? 86_400_000 : 0)).toISOString();
    parts.push(dateOnly ? sql`t.created_at < ${end}::timestamptz` : sql`t.created_at <= ${end}::timestamptz`);
  }
  if (filters.minAmount !== undefined) parts.push(sql`abs(t.amount) >= ${filters.minAmount}::numeric`);
  if (filters.maxAmount !== undefined) parts.push(sql`abs(t.amount) <= ${filters.maxAmount}::numeric`);
  if (filters.debtId) parts.push(sql`t.debt_id = ${filters.debtId}::uuid`);
  if (filters.incomeId) parts.push(sql`t.income_id = ${filters.incomeId}::uuid`);
  if (filters.internalTransfer !== undefined) parts.push(sql`t.is_internal_transfer = ${filters.internalTransfer}`);
  return sql.join(parts, sql` AND `);
}

export const TransactionRepositoryPostgresLayer = Layer.effect(
  TransactionRepository,
  Effect.gen(function* () {
    const db = yield* DatabaseService;
    return {
      list: (userId: string, filters: TransactionFilters) => Effect.tryPromise({
        try: async () => {
          const column = { date: sql`t.created_at`, amount: sql`abs(t.amount)`, description: sql`t.description` }[filters.sortBy];
          const direction = filters.sortOrder === "asc" ? sql`ASC` : sql`DESC`;
          const order = sql`${column} ${direction} NULLS LAST, t.id ${direction}`;
          // Count and page share one statement/snapshot, including empty pages.
          // The running balance covers the accounts in the account filter (all without one). It is taken over
          // every visible movement in date order, so no other filter and no sort order can change it.
          const scope = filters.accountIds.length
            ? sql`AND e.account_id IN (${sql.join(filters.accountIds.map((id) => sql`${id}::uuid`), sql`, `)})` : sql``;
          const rows = await db.execute<Pick<TransactionList, "items" | "summary" | "total">>(sql`
            WITH visible AS (${visibleTransactions(userId)}),
            effects AS (${ledgerEffects}),
            running AS (
              SELECT t.id, sum(d.delta) OVER (ORDER BY t.created_at, t.id) AS balance_after
              FROM visible t LEFT JOIN (
                SELECT e.transaction_id, sum(e.amount) AS delta FROM effects e
                WHERE e.state = 'Completed' ${scope} GROUP BY e.transaction_id
              ) d ON d.transaction_id = t.id
            ),
            filtered AS (SELECT * FROM visible t WHERE ${conditions(filters)}),
            page AS (
              SELECT ${dto} || jsonb_build_object('balance_after',
                  ${money(sql`(SELECT r.balance_after FROM running r WHERE r.id = t.id)`)}) AS dto,
                row_number() OVER (ORDER BY ${order}) AS position
              FROM filtered t ORDER BY ${order}
              LIMIT ${filters.limit} OFFSET ${(filters.page - 1) * filters.limit}
            )
            SELECT COALESCE((SELECT jsonb_agg(dto ORDER BY position) FROM page), '[]'::jsonb) AS items,
              (SELECT count(*)::integer FROM filtered) AS total,
              (SELECT jsonb_build_object(
                'income', ${money(sql`sum(abs(amount)) FILTER (WHERE kind = 'income')`)},
                'expense', ${money(sql`sum(abs(amount)) FILTER (WHERE kind = 'expense')`)},
                'net', ${money(sql`sum(CASE kind WHEN 'income' THEN abs(amount) WHEN 'expense' THEN -abs(amount) END)`)},
                'moved', ${money(sql`sum(abs(amount)) FILTER (WHERE kind = 'transfer')`)},
                'counts', jsonb_build_object(
                  'income', count(*) FILTER (WHERE kind = 'income'),
                  'expense', count(*) FILTER (WHERE kind = 'expense'),
                  'transfer', count(*) FILTER (WHERE kind = 'transfer'))
              ) FROM filtered) AS summary
          `);
          const { items, summary, total } = rows[0]!;
          return { items, summary, total, page: filters.page, limit: filters.limit,
            has_more: filters.page * filters.limit < total } satisfies TransactionList;
        },
        catch: (cause) => new DatabaseError({ message: "Failed to list transactions", cause }),
      }),
      setCategory: (userId: string, id: string, categoryId: string | null) => Effect.tryPromise({
        try: async () => db.transaction(async (tx) => {
          // Recheck ownership and kind in the mutation itself to avoid races with validation.
          const rows = await tx.execute<{ id: string }>(sql`
            WITH visible AS (${visibleTransactions(userId)})
            UPDATE transactions t SET category_id = ${categoryId}::uuid, updated_at = now()
            WHERE t.id = ${id}::uuid AND t.id IN (SELECT id FROM visible)
              AND (${categoryId}::uuid IS NULL OR EXISTS (
                SELECT 1 FROM categories c WHERE c.id = ${categoryId}::uuid AND c.user_id = ${userId}
                  AND ((c.kind = 'income' AND t.type = 'income')
                    OR (c.kind = 'expense' AND t.type = 'expense'))
              )) RETURNING t.id
          `);
          if (!rows.length) return null;
          const result = await tx.execute<{ dto: TransactionDetail }>(readDetail(userId, id));
          return result[0]?.dto ?? null;
        }),
        catch: (cause) => new DatabaseError({ message: "Failed to set transaction category", cause }),
      }),
      findById: (userId: string, id: string) => Effect.tryPromise({
        try: async () => {
          const rows = await db.execute<{ dto: TransactionDetail }>(readDetail(userId, id));
          return rows[0]?.dto ?? null;
        },
        catch: (cause) => new DatabaseError({ message: "Failed to read transaction", cause }),
      }),
    };
  }),
);
