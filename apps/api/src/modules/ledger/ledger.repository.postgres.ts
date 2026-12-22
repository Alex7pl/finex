import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { Effect, Layer } from "effect";
import { DatabaseService } from "@/db/db.service.js";
import { DatabaseError } from "@/shared/errors.js";
import { cents, money } from "@/shared/money.js";
import { ValidationError } from "@finex/shared/errors.js";
import { debtFigures, type DebtTerms } from "@finex/shared/ledger/debt-schedule.js";
import { SourceNotFound, type SourceDto, type SourceKind, type SourceWrite, type MovementWrite, type TransferWrite, type SplitWrite } from "@finex/shared/ledger/ledger.schema.js";
import { TransactionNotFound } from "@finex/shared/transactions/transactions.errors.js";
import { currentMonth, invalid } from "../budgets/planning.validation.js";
import { debtInput, incomeInput } from "./ledger.validation.js";
import { LedgerRepository } from "./ledger.repository.js";

type Db = typeof DatabaseService.Service;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
const table = (kind: SourceKind) => sql.identifier(kind === "debt" ? "debts" : "incomes");
const sourceColumn = (kind: SourceKind) => sql.identifier(kind === "debt" ? "debt_id" : "income_id");
type StoredSource = SourceWrite & { id: string; quota?: string; created_month: string; due_month: string | null };
const madridMonth = (value: ReturnType<typeof sql>) => sql`to_char(${value} AT TIME ZONE 'Europe/Madrid', 'YYYY-MM')`;
const toCents = (value: string | null | undefined) => value == null ? null : Number(cents(value));
const toMoney = (value: number | null | undefined) => value == null ? null : money(BigInt(value));
const debtTerms = (r: Pick<StoredSource, "payment_type" | "capital" | "interests" | "interest_rate" | "amount" | "created_month" | "due_month">): DebtTerms => ({
  payment_type: r.payment_type ?? "installments", capital: toCents(r.capital), interests: toCents(r.interests),
  rate: r.interest_rate == null ? null : Number(r.interest_rate), quota: toCents(r.amount),
  created_month: r.created_month, due_month: r.due_month,
});
// One row per movement of a source, leaving out anything that touches another user's account.
const movementsOf = (kind: SourceKind, source: ReturnType<typeof sql>, user: ReturnType<typeof sql>) => sql`
  SELECT t.created_at, abs(t.amount) AS amount, COALESCE(t.interest_amount, 0) AS interest,
    COALESCE(sum(abs(s.amount)) FILTER (WHERE s.state = 'Completed'), 0) AS settled,
    COALESCE(sum(abs(s.amount)) FILTER (WHERE s.state = 'Pending'), 0) AS pending
  FROM transactions t LEFT JOIN transactions_splits s ON s.transaction_id = t.id
  WHERE t.${sourceColumn(kind)} = ${source} AND t.user_id = ${user}
    AND (t."from" IS NULL OR EXISTS (SELECT 1 FROM accounts a WHERE a.id = t."from" AND a.user_id = ${user}))
    AND NOT EXISTS (SELECT 1 FROM transactions_splits xs JOIN accounts xa ON xa.id = xs.account_id
      WHERE xs.transaction_id = t.id AND xa.user_id <> ${user})
  GROUP BY t.id`;

async function lockSource(tx: Tx, user: string, kind: SourceKind, id: string) {
  const rows = await tx.execute<StoredSource>(sql`SELECT *, ${kind === "debt" ? sql`quota` : sql`amount`} AS amount,
      ${madridMonth(sql`created_at`)} AS created_month, ${kind === "debt" ? madridMonth(sql`time_limit`) : sql`NULL::text`} AS due_month
    FROM ${table(kind)} WHERE id = ${id}::uuid AND user_id = ${user}::uuid FOR UPDATE`);
  if (!rows[0]) throw new SourceNotFound({ id });
  return { ...rows[0], time_limit: rows[0].time_limit ? new Date(rows[0].time_limit).toISOString() : null };
}
async function validateReferences(tx: Tx, user: string, type: "income" | "expense" | "transfer", category: string | null, accounts: readonly string[], budgets: readonly (string | null | undefined)[] = []) {
  // Locks keep ownership/category checks valid until the write commits.
  for (const id of [...new Set(accounts)].sort()) {
    const rows = await tx.execute(sql`SELECT id FROM accounts WHERE id = ${id}::uuid AND user_id = ${user}::uuid FOR SHARE`);
    if (!rows.length) throw invalid("Expected owned accounts");
  }
  if (category) {
    const rows = await tx.execute(sql`SELECT id FROM categories
      WHERE id = ${category}::uuid AND user_id = ${user}::uuid AND kind = ${type} FOR SHARE`);
    if (!rows.length) throw invalid("Expected an owned category matching the movement type");
  }
  // Money coming in can only count towards a goal; a spending cap takes expenses.
  for (const id of [...new Set(budgets)].sort()) {
    if (!id) continue;
    const rows = await tx.execute(sql`SELECT id FROM budgets WHERE id = ${id}::uuid AND user_id = ${user}::uuid
      ${type === "expense" ? sql`` : sql`AND direction = 'saving'`} FOR SHARE`);
    if (!rows.length) throw invalid("Expected an owned budget that accepts this movement type");
  }
}
function validateSplits(amount: string, splits: readonly SplitWrite[]) {
  if (!splits.length || splits.some((s) => cents(s.amount) <= 0n) ||
    splits.reduce((sum, s) => sum + cents(s.amount), 0n) !== cents(amount)) {
    throw invalid("Split amounts must equal the positive movement amount");
  }
}
async function insertSplits(tx: Tx, id: string, splits: readonly SplitWrite[]) {
  const values = splits.map((s) => sql`(${randomUUID()}::uuid, ${id}::uuid, ${s.account_id}::uuid, ${s.amount}::numeric, ${s.state}, ${s.budget_id ?? null}::uuid)`);
  await tx.execute(sql`INSERT INTO transactions_splits (id, transaction_id, account_id, amount, state, budget_id)
    VALUES ${sql.join(values, sql`, `)}`);
}
// The chosen day keeps the time of `base`, so movements of a day stay in order, and never lands in the future.
const madridInstant = (date: string | undefined, base: ReturnType<typeof sql>) => date
  ? sql`LEAST(now(), (${date}::date + (${base} AT TIME ZONE 'Europe/Madrid')::time) AT TIME ZONE 'Europe/Madrid')`
  : base;
async function insertMovement(tx: Tx, user: string, data: MovementWrite, source?: { kind: SourceKind; id: string; interest?: string | null }) {
  validateSplits(data.amount, data.splits);
  await validateReferences(tx, user, data.type, data.category_id, data.splits.map((s) => s.account_id), data.splits.map((s) => s.budget_id));
  const id = randomUUID();
  await tx.execute(sql`INSERT INTO transactions (id, user_id, type, description, amount, category_id, debt_id, income_id, interest_amount, created_at)
    VALUES (${id}::uuid, ${user}::uuid, ${data.type}, ${data.description}, ${data.amount}::numeric, ${data.category_id}::uuid,
      ${source?.kind === "debt" ? source.id : null}::uuid, ${source?.kind === "income" ? source.id : null}::uuid, ${source?.interest ?? null}::numeric, ${madridInstant(data.date, sql`now()`)})`);
  await insertSplits(tx, id, data.splits);
  return id;
}
async function validateTransfer(tx: Tx, user: string, data: TransferWrite) {
  const accounts = data.splits.map((s) => s.account_id);
  if (accounts.includes(data.from_account_id) || new Set(accounts).size !== accounts.length) {
    throw invalid("Transfers require distinct destination accounts that differ from the origin");
  }
  validateSplits(data.amount, data.splits);
  await validateReferences(tx, user, "transfer", null, [data.from_account_id, ...accounts], data.splits.map((s) => s.budget_id));
}
async function insertTransfer(tx: Tx, user: string, data: TransferWrite) {
  await validateTransfer(tx, user, data);
  const id = randomUUID();
  await tx.execute(sql`INSERT INTO transactions (id, user_id, type, description, amount, category_id, "from", created_at)
    VALUES (${id}::uuid, ${user}::uuid, 'transfer', ${data.description}, ${data.amount}::numeric, NULL, ${data.from_account_id}::uuid, ${madridInstant(data.date, sql`now()`)})`);
  await insertSplits(tx, id, data.splits.map((s) => ({ ...s, state: "Completed" })));
  return id;
}
// Everything registered on a source, pending or settled: the basis of the payment limit and of the outstanding capital.
async function registered(tx: Tx, user: string, kind: SourceKind, id: string, month = currentMonth(), except?: string) {
  const rows = await tx.execute<{ accrued: string; interest: string; month_accrued: string }>(sql`
    SELECT COALESCE(sum(abs(amount)), 0)::text AS accrued, COALESCE(sum(interest_amount), 0)::text AS interest,
      COALESCE(sum(abs(amount)) FILTER (WHERE ${madridMonth(sql`created_at`)} = ${month}), 0)::text AS month_accrued
    FROM transactions WHERE ${sourceColumn(kind)} = ${id}::uuid AND user_id = ${user}::uuid
      ${except ? sql`AND id <> ${except}::uuid` : sql``}`);
  const accrued = toCents(rows[0]!.accrued)!, interest = toCents(rows[0]!.interest)!;
  return { accrued, settled: 0, principal: accrued - interest, interest, monthAccrued: toCents(rows[0]!.month_accrued)! };
}
type StoredMovement = { type: MovementWrite["type"] | "transfer"; amount: string; category_id: string | null; debt_id: string | null; interest_amount: string | null };
async function lockMovement(tx: Tx, user: string, id: string) {
  const rows = await tx.execute<StoredMovement>(sql`SELECT type, abs(amount)::text AS amount, category_id, debt_id, interest_amount::text
    FROM transactions WHERE id = ${id}::uuid AND user_id = ${user}::uuid FOR UPDATE`);
  // Existing malformed cross-user associations cannot be mutated.
  const foreign = await tx.execute(sql`SELECT a.id FROM accounts a WHERE a.user_id <> ${user}::uuid
    AND (a.id IN (SELECT account_id FROM transactions_splits WHERE transaction_id = ${id}::uuid)
      OR a.id = (SELECT "from" FROM transactions WHERE id = ${id}::uuid))`);
  if (!rows[0] || foreign.length) throw new TransactionNotFound({ id });
  return rows[0];
}
async function replaceSplits(tx: Tx, id: string, splits: readonly SplitWrite[]) {
  await tx.execute(sql`DELETE FROM transactions_splits WHERE transaction_id = ${id}::uuid`);
  await insertSplits(tx, id, splits);
}
// The interest part of a payment stays fixed, so a new amount only changes how much capital it pays off.
async function validatePaymentAmount(tx: Tx, user: string, id: string, movement: StoredMovement, amount: string) {
  const interest = toCents(movement.interest_amount) ?? 0, next = toCents(amount)!;
  if (next < interest) throw invalid("A payment must cover its interest");
  if (!movement.debt_id || next <= toCents(movement.amount)!) return;
  const source = await lockSource(tx, user, "debt", movement.debt_id), month = currentMonth();
  const terms = debtTerms(source);
  const figures = debtFigures(terms, await registered(tx, user, "debt", movement.debt_id, month, id), month);
  if (!figures) return;
  const limit = terms.rate && terms.payment_type === "installments" ? figures.remaining + interest : figures.payoff;
  if (next > limit) throw invalid("The payment exceeds the remaining debt");
}
export const LedgerRepositoryPostgresLayer = Layer.effect(LedgerRepository, Effect.gen(function* () {
  const db = yield* DatabaseService;
  const run = <A>(task: () => Promise<A>) => Effect.tryPromise({
    try: task,
    catch: (cause) => cause instanceof ValidationError || cause instanceof SourceNotFound || cause instanceof TransactionNotFound
      ? cause : new DatabaseError({ message: "Ledger database operation failed", cause }),
  });
  return LedgerRepository.of({
    list: (user, kind, id, month = currentMonth()) => run(async () => {
      type Row = Omit<SourceDto, "total_amount" | "remaining_amount" | "interest_total" | "interest_paid" | "installments_left" | "end_month" | "next_interest" | "payoff_amount">
        & { created_month: string; due_month: string | null; principal: string; interest: string };
      const rows = await db.execute<Row>(sql`
        SELECT o.id, ${kind}::text AS kind, o.name, o.account_id, o.category_id,
          ${kind === "debt" ? sql`o.quota` : sql`o.amount`}::text AS amount, o.is_active,
          ${kind === "debt" ? sql`o.payment_type::text` : sql`NULL::text`} AS payment_type,
          ${kind === "debt" ? sql`o.interest_rate::text` : sql`NULL::text`} AS interest_rate,
          ${kind === "debt" ? sql`o.capital::text` : sql`NULL::text`} AS capital,
          ${kind === "debt" ? sql`o.interests::text` : sql`NULL::text`} AS interests,
          ${kind === "debt" ? sql`to_char(o.time_limit AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')` : sql`NULL::text`} AS time_limit,
          COALESCE(h.accrued, 0)::text AS accrued_amount,
          COALESCE(h.settled, 0)::text AS settled_amount,
          COALESCE(h.pending, 0)::text AS pending_amount,
          COALESCE(h.month_accrued, 0)::text AS month_accrued_amount,
          COALESCE(h.month_settled, 0)::text AS month_settled_amount,
          COALESCE(h.principal, 0)::text AS principal, COALESCE(h.interest, 0)::text AS interest,
          COALESCE(h.count, 0)::integer AS transaction_count,
          ${madridMonth(sql`o.created_at`)} AS created_month,
          ${kind === "debt" ? madridMonth(sql`o.time_limit`) : sql`NULL::text`} AS due_month,
          to_char(o.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_at,
          to_char(o.updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS updated_at
        FROM ${table(kind)} o
        LEFT JOIN LATERAL (
          SELECT sum(p.amount) AS accrued, sum(p.settled) AS settled, sum(p.pending) AS pending, count(*) AS count,
            sum(p.amount - p.interest) AS principal, sum(p.interest) AS interest,
            sum(p.amount) FILTER (WHERE ${madridMonth(sql`p.created_at`)} = ${month}) AS month_accrued,
            sum(p.settled) FILTER (WHERE ${madridMonth(sql`p.created_at`)} = ${month}) AS month_settled
          FROM (${movementsOf(kind, sql`o.id`, sql`o.user_id`)}) p
        ) h ON true
        WHERE o.user_id = ${user}::uuid ${id ? sql`AND o.id = ${id}::uuid` : sql``}
          AND EXISTS (SELECT 1 FROM accounts a WHERE a.id = o.account_id AND a.user_id = o.user_id)
        ORDER BY o.created_at DESC, o.id DESC`);
      return [...rows].map(({ created_month, due_month, principal, interest, ...r }) => {
        const sums = { accrued: toCents(r.accrued_amount)!, settled: toCents(r.settled_amount)!, principal: toCents(principal)!,
          interest: toCents(interest)!, monthAccrued: toCents(r.month_accrued_amount)! };
        // Open-ended debts and incomes have no total, so every derived figure stays null.
        const f = kind === "debt" ? debtFigures(debtTerms({ ...r, created_month, due_month } as StoredSource), sums, month) : null;
        return { ...r,
          accrued_amount: toMoney(sums.accrued)!, settled_amount: toMoney(sums.settled)!,
          pending_amount: money(cents(r.pending_amount)),
          month_accrued_amount: toMoney(sums.monthAccrued)!, month_settled_amount: money(cents(r.month_settled_amount)),
          total_amount: toMoney(f?.total), remaining_amount: toMoney(f?.remaining),
          interest_total: toMoney(f?.interest_total), interest_paid: toMoney(f?.interest_paid),
          installments_left: f?.installments_left ?? null, end_month: f?.end_month ?? null,
          next_interest: toMoney(f?.next_interest), payoff_amount: toMoney(f?.payoff),
        };
      });
    }),
    history: (user, kind, id) => run(async () => {
      const rows = await db.execute<{ month: string; accrued: string; settled: string; interest: string }>(sql`
        SELECT ${madridMonth(sql`p.created_at`)} AS month, sum(p.amount)::text AS accrued,
          sum(p.settled)::text AS settled, sum(p.interest)::text AS interest
        FROM (${movementsOf(kind, sql`${id}::uuid`, sql`${user}::uuid`)}) p
        GROUP BY 1 ORDER BY 1`);
      return [...rows].map((r) => ({ month: r.month, accrued: money(cents(r.accrued)), settled: money(cents(r.settled)), interest: money(cents(r.interest)) }));
    }),
    save: (user, kind, patch, id) => run(() => db.transaction(async (tx) => {
      const previous = id ? await lockSource(tx, user, kind, id) : {};
      const fields = ["name", "account_id", "category_id", "amount", "is_active", ...(kind === "debt" ? ["capital", "interests", "time_limit", "interest_rate", "payment_type"] : [])];
      const parsed = (kind === "debt" ? debtInput : incomeInput).safeParse({
        ...Object.fromEntries(Object.entries(previous).filter(([key]) => fields.includes(key))),
        ...patch,
      });
      if (!parsed.success) throw invalid("Invalid source fields");
      const data: SourceWrite = { capital: null, interests: null, time_limit: null, interest_rate: null, payment_type: "installments", ...parsed.data };
      await validateReferences(tx, user, kind === "debt" ? "expense" : "income", data.category_id, [data.account_id]);
      const capital = data.capital;
      const interests = data.interests;
      if (capital === null && interests !== null) throw invalid("Interest requires capital");
      // With a rate the total follows the payments, so there is no fixed total to fall below.
      if (id && capital !== null && !data.interest_rate && (await registered(tx, user, kind, id)).accrued > Number(cents(capital) + cents(interests ?? "0"))) {
        throw invalid("Debt total cannot be less than the amount already accrued");
      }
      const sourceId = id ?? randomUUID();
      if (id) {
        await tx.execute(sql`UPDATE ${table(kind)} SET name = ${data.name}, account_id = ${data.account_id}::uuid,
          category_id = ${data.category_id}::uuid, is_active = ${data.is_active}, updated_at = now(),
          ${kind === "debt" ? sql`quota = ${data.amount}::numeric, capital = ${capital}::numeric,
            interests = ${interests}::numeric, time_limit = ${data.time_limit}::timestamptz,
            interest_rate = ${data.interest_rate ?? null}::numeric, payment_type = ${data.payment_type ?? "installments"}` : sql`amount = ${data.amount}::numeric`}
          WHERE id = ${id}::uuid AND user_id = ${user}::uuid`);
      } else if (kind === "debt") {
        await tx.execute(sql`INSERT INTO debts (id, user_id, name, account_id, category_id, is_active, quota, capital, interests, time_limit, interest_rate, payment_type)
          VALUES (${sourceId}::uuid, ${user}::uuid, ${data.name}, ${data.account_id}::uuid, ${data.category_id}::uuid,
            ${data.is_active}, ${data.amount}::numeric, ${capital}::numeric, ${interests}::numeric, ${data.time_limit}::timestamptz,
            ${data.interest_rate ?? null}::numeric, ${data.payment_type ?? "installments"})`);
      } else {
        await tx.execute(sql`INSERT INTO incomes (id, user_id, name, account_id, category_id, is_active, amount)
          VALUES (${sourceId}::uuid, ${user}::uuid, ${data.name}, ${data.account_id}::uuid, ${data.category_id}::uuid, ${data.is_active}, ${data.amount}::numeric)`);
      }
      return sourceId;
    })),
    delete: (user, kind, id) => run(() => db.transaction(async (tx) => {
      await lockSource(tx, user, kind, id);
      await tx.execute(sql`DELETE FROM ${table(kind)} WHERE id = ${id}::uuid AND user_id = ${user}::uuid`);
    })),
    createMovement: (user, data) => run(() => db.transaction((tx) => insertMovement(tx, user, data))),
    createTransfer: (user, data) => run(() => db.transaction((tx) => insertTransfer(tx, user, data))),
    accrue: (user, kind, id, input) => run(() => db.transaction(async (tx) => {
      const source = await lockSource(tx, user, kind, id);
      if (!source.is_active) throw invalid("Inactive sources cannot accrue movements");
      let amount = input.amount ?? source.amount, interest: string | null = null;
      if (kind === "debt" && source.capital !== null) {
        const month = currentMonth(), sums = await registered(tx, user, kind, id, month);
        const terms = debtTerms(source), figures = debtFigures(terms, sums, month)!;
        // Without an amount: the quota, or whatever settles the debt when that is less.
        amount = input.amount ?? money(BigInt(Math.min(terms.quota ?? figures.payoff, figures.payoff)));
        if (cents(amount) > BigInt(figures.payoff)) {
          throw invalid("Accrual exceeds the remaining debt; adjust the last installment amount");
        }
        // The interest part is fixed now: later rate changes only reach later payments.
        if (terms.rate && terms.payment_type === "installments") {
          interest = money(BigInt(Math.min(Number(cents(amount)), sums.monthAccrued > 0 ? 0 : figures.next_interest ?? 0)));
        }
      }
      if (amount === null) throw invalid("An amount is required");
      return insertMovement(tx, user, {
        type: kind === "debt" ? "expense" : "income", amount,
        description: input.description ?? source.name, category_id: source.category_id,
        splits: input.splits ?? [{ account_id: source.account_id, amount, state: "Pending" }],
      }, { kind, id, interest });
    })),
    updateMovement: (user, id, data) => run(() => db.transaction(async (tx) => {
      const movement = await lockMovement(tx, user, id);
      if (movement.type !== data.type) throw invalid("The movement type cannot change");
      if (data.type === "transfer") await validateTransfer(tx, user, data);
      else {
        validateSplits(data.amount, data.splits);
        await validateReferences(tx, user, data.type, data.category_id, data.splits.map((s) => s.account_id), data.splits.map((s) => s.budget_id));
        await validatePaymentAmount(tx, user, id, movement, data.amount);
      }
      await tx.execute(sql`UPDATE transactions SET description = ${data.description}, amount = ${data.amount}::numeric,
        category_id = ${data.type === "transfer" ? null : data.category_id}::uuid,
        "from" = ${data.type === "transfer" ? sql`${data.from_account_id}::uuid` : sql`"from"`},
        created_at = ${madridInstant(data.date, sql`created_at`)}, updated_at = now() WHERE id = ${id}::uuid`);
      await replaceSplits(tx, id, data.splits);
    })),
    deleteMovement: (user, id) => run(() => db.transaction(async (tx) => {
      await lockMovement(tx, user, id);
      await tx.execute(sql`DELETE FROM transactions WHERE id = ${id}::uuid`);
    })),
    settle: (user, id, splits) => run(() => db.transaction(async (tx) => {
      const movement = await lockMovement(tx, user, id);
      if (movement.type === "transfer") throw invalid("Settlement only supports income and expense movements");
      validateSplits(movement.amount, splits);
      await validateReferences(tx, user, movement.type, movement.category_id, splits.map((s) => s.account_id), splits.map((s) => s.budget_id));
      await replaceSplits(tx, id, splits);
      await tx.execute(sql`UPDATE transactions SET updated_at = now() WHERE id = ${id}::uuid`);
    })),
  });
}));
