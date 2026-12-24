import assert from "node:assert/strict";
import test from "node:test";
import { cents } from "@/shared/money.js";
import { monthAt, monthIndex } from "@finex/shared/ledger/debt-schedule.js";
import { currentDate, currentMonth } from "../budgets/planning.validation.js";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { Effect, Schema } from "effect";
import { DatabaseService } from "@/db/db.service.js";
import { SourceDto, type SourceWrite } from "@finex/shared/ledger/ledger.schema.js";
import { LedgerRepository } from "./ledger.repository.js";
import { LedgerRepositoryPostgresLayer } from "./ledger.repository.postgres.js";
import { TransactionRepository } from "../transactions/transactions.repository.js";
import { TransactionRepositoryPostgresLayer } from "../transactions/transactions.repository.postgres.js";

test("ledger accrual, settlement, debt progress and history use owned, balanced allocations atomically", {
  skip: !process.env.TRANSACTIONS_TEST_DATABASE_URL,
}, async (t) => {
  const client = postgres(process.env.TRANSACTIONS_TEST_DATABASE_URL!, { max: 1 });
  const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
  const user = id(1), other = id(2), a = id(10), b = id(11), foreign = id(12), expense = id(20), income = id(21);
  try {
    await client.unsafe(`
      CREATE TEMP TABLE accounts (id uuid PRIMARY KEY, user_id uuid, name text, color text);
      CREATE TEMP TABLE categories (id uuid PRIMARY KEY, user_id uuid, kind text, name text, emoji text, color text, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
      CREATE TEMP TABLE debts (id uuid PRIMARY KEY, user_id uuid, name text NOT NULL, account_id uuid REFERENCES accounts(id), category_id uuid REFERENCES categories(id), quota numeric(12,2), capital numeric(12,2), interests numeric(12,2), time_limit timestamptz, is_active boolean, interest_rate numeric(5,2), payment_type text DEFAULT 'installments', created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
      CREATE TEMP TABLE incomes (id uuid PRIMARY KEY, user_id uuid, name text NOT NULL, account_id uuid REFERENCES accounts(id), category_id uuid REFERENCES categories(id), amount numeric(12,2), is_active boolean, plan jsonb, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
      CREATE TEMP TABLE budgets (id uuid PRIMARY KEY, user_id uuid, name text, direction text);
      CREATE TEMP TABLE transactions (id uuid PRIMARY KEY, user_id uuid, type text, description text, category_id uuid, amount numeric(12,2), "from" uuid, debt_id uuid REFERENCES debts(id) ON DELETE SET NULL, income_id uuid REFERENCES incomes(id) ON DELETE SET NULL, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now(), interest_amount numeric(12,2));
      CREATE TEMP TABLE transactions_splits (id uuid PRIMARY KEY, transaction_id uuid REFERENCES transactions(id) ON DELETE CASCADE, account_id uuid REFERENCES accounts(id), amount numeric(12,2), state text, budget_id uuid REFERENCES budgets(id) ON DELETE SET NULL);
    `);
    const cap = id(50), goal = id(51), foreignGoal = id(52);
    await client`INSERT INTO budgets VALUES (${cap}, ${user}, 'Food', 'spending'), (${goal}, ${user}, 'Trip', 'saving'), (${foreignGoal}, ${other}, 'Private', 'saving')`;
    await client`INSERT INTO accounts VALUES (${a}, ${user}, 'Main', null), (${b}, ${user}, 'Savings', null), (${foreign}, ${other}, 'Private', null)`;
    await client`INSERT INTO categories (id, user_id, kind, name) VALUES (${expense}, ${user}, 'expense', 'Rent'), (${income}, ${user}, 'income', 'Salary'), (${id(22)}, ${other}, 'income', 'Private')`;
    const provide = <A, E, R>(program: Effect.Effect<A, E, R>) => program.pipe(
      Effect.provide(LedgerRepositoryPostgresLayer), Effect.provide(TransactionRepositoryPostgresLayer),
      Effect.provideService(DatabaseService, drizzle(client)),
    ) as Effect.Effect<A, E>;
    const repo = await Effect.runPromise(provide(LedgerRepository));
    const transactions = await Effect.runPromise(provide(TransactionRepository));
    const run = Effect.runPromise;
    const rejected = async <A, E>(effect: Effect.Effect<A, E>, tag = "ValidationError") => {
      const result = await run(Effect.either(effect));
      assert.equal(result._tag, "Left");
      if (result._tag === "Left") assert.equal((result.left as { _tag: string })._tag, tag);
    };
    const base: SourceWrite = { name: "Rent", amount: "0.30", account_id: a, category_id: expense,
      is_active: true, capital: null, interests: null, time_limit: null };
    const debt = await run(repo.save(user, "debt", { ...base, capital: "0.90", interests: "0.10", time_limit: "2027-01-01T00:00:00Z" }));
    const summary = async () => Schema.decodeUnknownSync(SourceDto)((await run(repo.list(user, "debt", debt)))[0]);
    let first = "";
    await t.test("devengar creates pending expense; splits settle exact cents once without double counting", async () => {
      first = await run(repo.accrue(user, "debt", debt, {}));
      const movement = await run(transactions.findById(user, first));
      assert.equal(movement?.type, "expense");
      assert.equal(movement?.debt_id, debt);
      assert.equal(movement?.state, "Pending");
      let data = await summary();
      assert.equal(data.accrued_amount, "0.30");
      assert.equal(data.pending_amount, "0.30");
      assert.equal(data.settled_amount, "0.00");
      assert.equal(data.remaining_amount, "1.00");
      await run(repo.settle(user, first, [{ account_id: a, amount: "0.10", state: "Completed" }, { account_id: b, amount: "0.20", state: "Pending" }]));
      data = await summary();
      assert.equal(data.settled_amount, "0.10");
      assert.equal(data.pending_amount, "0.20");
      assert.equal(data.remaining_amount, "0.90");
      assert.equal(data.transaction_count, 1);
      await run(repo.settle(user, first, [{ account_id: a, amount: "0.10", state: "Completed" }, { account_id: b, amount: "0.20", state: "Completed" }]));
      assert.equal((await summary()).remaining_amount, "0.70");
    });
    await t.test("source edits preserve movement values; finite debts cannot over-accrue or shrink below history", async () => {
      await run(repo.save(user, "debt", { amount: "0.70", name: "New name", account_id: b }, debt));
      const original = await run(transactions.findById(user, first));
      assert.equal(original?.amount, "0.30");
      assert.equal(original?.description, "Rent");
      assert.equal(original?.splits[0]?.account.id === a || original?.splits[1]?.account.id === a, true);
      await run(repo.accrue(user, "debt", debt, {}));
      await rejected(repo.accrue(user, "debt", debt, { amount: "0.01" }));
      await rejected(repo.save(user, "debt", { capital: "0.01" }, debt));
      assert.equal((await summary()).accrued_amount, "1.00");
    });
    await t.test("foreign references, wrong categories and unbalanced splits roll back all writes", async () => {
      await rejected(repo.accrue(other, "debt", debt, {}), "SourceNotFound");
      await rejected(repo.settle(other, first, [{ account_id: foreign, amount: "0.30", state: "Completed" }]), "TransactionNotFound");
      await rejected(repo.settle(user, first, [{ account_id: foreign, amount: "0.30", state: "Completed" }]));
      await rejected(repo.settle(user, first, [{ account_id: a, amount: "0.29", state: "Completed" }]));
      await rejected(repo.save(user, "debt", { ...base, account_id: foreign }));
      await rejected(repo.save(user, "debt", { ...base, category_id: income }));
      await rejected(repo.save(user, "debt", { ...base, interests: "1" }));
      assert.equal((await summary()).settled_amount, "0.30");
      const before = (await client`SELECT count(*)::int AS n FROM transactions`)[0]!.n;
      await rejected(repo.createMovement(user, { type: "income", amount: "0.30", description: null, category_id: income,
        splits: [{ account_id: a, amount: "0.10", state: "Completed" }, { account_id: foreign, amount: "0.20", state: "Completed" }] }));
      assert.equal((await client`SELECT count(*)::int AS n FROM transactions`)[0]!.n, before);
    });
    await t.test("unlimited debts have no remaining total and inactive definitions cannot accrue", async () => {
      const unlimited = await run(repo.save(user, "debt", base));
      await run(repo.accrue(user, "debt", unlimited, { amount: "100.00" }));
      const data = (await run(repo.list(user, "debt", unlimited)))[0]!;
      assert.equal(data.total_amount, null);
      assert.equal(data.remaining_amount, null);
      await run(repo.save(user, "debt", { is_active: false }, unlimited));
      await rejected(repo.accrue(user, "debt", unlimited, {}));
    });
    await t.test("income supports multiple receiving accounts; deleting source keeps transaction history", async () => {
      const source = await run(repo.save(user, "income", { name: "Salary", amount: "2000", account_id: a, category_id: income, is_active: true }));
      const movement = await run(repo.accrue(user, "income", source, { amount: "2100", splits: [
        { account_id: a, amount: "1600", state: "Completed" }, { account_id: b, amount: "500", state: "Completed" },
      ] }));
      const data = Schema.decodeUnknownSync(SourceDto)((await run(repo.list(user, "income", source)))[0]);
      assert.equal(data.settled_amount, "2100.00");
      assert.equal(data.transaction_count, 1);
      await run(repo.save(user, "income", { amount: "2200" }, source));
      assert.equal((await run(transactions.findById(user, movement)))?.amount, "2100.00");
      await run(repo.delete(user, "income", source));
      const retained = await run(transactions.findById(user, movement));
      assert.equal(retained?.income_id, null);
      assert.equal(retained?.amount, "2100.00");
      assert.equal(retained?.splits.length, 2);
    });
    await t.test("manual movement has no source", async () => {
      const movement = await run(repo.createMovement(user, { type: "expense", amount: "2", category_id: expense, description: "Coffee",
        splits: [{ account_id: a, amount: "2", state: "Completed" }] }));
      const data = await run(transactions.findById(user, movement));
      assert.equal(data?.debt_id, null);
      assert.equal(data?.income_id, null);
    });
    await t.test("transfer leaves one account and lands completed on several, without category", async () => {
      await client`INSERT INTO accounts VALUES (${id(13)}, ${user}, 'Trips', null)`;
      const c = id(13);
      const movement = await run(repo.createTransfer(user, { type: "transfer", amount: "15.25", description: "Ahorro",
        from_account_id: a, splits: [{ account_id: b, amount: "10.00", state: "Completed", budget_id: goal }, { account_id: c, amount: "5.25", state: "Completed" }] }));
      const data = await run(transactions.findById(user, movement));
      assert.equal(data?.type, "transfer");
      assert.equal(data?.amount, "15.25");
      assert.equal(data?.category_id, null);
      assert.equal(data?.state, "Completed");
      assert.equal(data?.is_internal_transfer, true);
      assert.equal(data?.from_account?.id, a);
      assert.deepEqual(data?.splits.map((s) => [s.account.id, s.amount, s.state, s.budget?.name ?? null]).sort(),
        [[b, "10.00", "Completed", "Trip"], [c, "5.25", "Completed", null]].sort());
      // The origin loses the whole amount; each destination gains its own line.
      const moved = Object.fromEntries(data!.effects.map((e) => [e.account.id, cents(e.after) - cents(e.before)]));
      assert.deepEqual(moved, { [a]: -1525n, [b]: 1000n, [c]: 525n });
      const before = (await client`SELECT count(*)::int AS n FROM transactions`)[0]!.n;
      const transfer = (from: string, splits: { account_id: string; amount: string; budget_id?: string }[], owner = user) =>
        repo.createTransfer(owner, { type: "transfer", amount: "1", description: null, from_account_id: from,
          splits: splits.map((s) => ({ ...s, state: "Completed" as const })) });
      await rejected(transfer(a, [{ account_id: foreign, amount: "1" }]));
      await rejected(transfer(foreign, [{ account_id: a, amount: "1" }]));
      await rejected(transfer(a, [{ account_id: b, amount: "1" }], other));
      await rejected(transfer(a, [{ account_id: a, amount: "1" }]));
      await rejected(transfer(a, [{ account_id: b, amount: "0.50" }, { account_id: c, amount: "0.40" }]));
      await rejected(transfer(a, [{ account_id: b, amount: "1", budget_id: cap }]));
      assert.equal((await client`SELECT count(*)::int AS n FROM transactions`)[0]!.n, before);
    });
    await t.test("lines link to owned budgets that accept the movement type; settling and deleting keep the movement", async () => {
      const expenseLines = (first: "Pending" | "Completed") => [
        { account_id: a, amount: "0.70", state: first, budget_id: cap }, { account_id: b, amount: "0.30", state: "Completed" as const, budget_id: goal }];
      const movement = await run(repo.createMovement(user, { type: "expense", amount: "1", category_id: expense, description: "Dinner",
        splits: expenseLines("Pending") }));
      const names = async () => (await run(transactions.findById(user, movement)))!.splits
        .map((s) => [s.amount, s.state, s.budget?.name ?? null]).sort();
      assert.deepEqual(await names(), [["0.30", "Completed", "Trip"], ["0.70", "Pending", "Food"]]);
      await run(repo.settle(user, movement, expenseLines("Completed")));
      assert.deepEqual(await names(), [["0.30", "Completed", "Trip"], ["0.70", "Completed", "Food"]]);
      const income = (budget_id: string) => repo.createMovement(user, { type: "income", amount: "1", category_id: null, description: null,
        splits: [{ account_id: a, amount: "1", state: "Completed", budget_id }] });
      await run(income(goal));
      await rejected(income(cap)); // money coming in cannot count towards a spending cap
      await rejected(income(foreignGoal));
      await rejected(repo.settle(user, movement, [{ account_id: a, amount: "1", state: "Completed", budget_id: foreignGoal }]));
      await client`DELETE FROM budgets WHERE id = ${cap}`;
      assert.deepEqual(await names(), [["0.30", "Completed", "Trip"], ["0.70", "Completed", null]]);
    });
    await t.test("editing replaces a movement and its lines, keeps its type and moves it to another day; deleting removes it", async () => {
      const line = (account_id: string, amount: string, budget_id: string | null = null) => ({ account_id, amount, state: "Completed" as const, budget_id });
      const data = { type: "expense" as const, amount: "3", category_id: expense, description: "Lunch", splits: [line(a, "3")] };
      const movement = await run(repo.createMovement(user, { ...data, date: "2026-03-10" }));
      const madrid = async (id: string) => (await client`SELECT to_char(created_at AT TIME ZONE 'Europe/Madrid', 'YYYY-MM-DD') AS day,
        to_char(created_at AT TIME ZONE 'Europe/Madrid', 'HH24:MI:SS.US') AS time, created_at <= now() AS past FROM transactions WHERE id = ${id}`)[0]!;
      const created = await madrid(movement);
      assert.equal(created.day, "2026-03-10");
      await run(repo.updateMovement(user, movement, { ...data, amount: "5", description: "Dinner", category_id: null, date: "2026-07-01",
        splits: [line(a, "2"), line(b, "3", goal)] }));
      const edited = await run(transactions.findById(user, movement));
      assert.deepEqual([edited?.amount, edited?.description, edited?.category_id], ["5.00", "Dinner", null]);
      assert.deepEqual(edited?.splits.map((s) => [s.account.id, s.amount, s.budget?.name ?? null]).sort(), [[a, "2.00", null], [b, "3.00", "Trip"]].sort());
      // Another day at the same time in Madrid, across a clock change; without a date nothing moves.
      assert.deepEqual(await madrid(movement), { ...created, day: "2026-07-01" });
      await run(repo.updateMovement(user, movement, data));
      assert.equal((await madrid(movement)).day, "2026-07-01");
      await client`UPDATE transactions SET created_at = '2026-03-10T22:59:59Z' WHERE id = ${movement}`;
      const today = currentDate();
      await run(repo.updateMovement(user, movement, { ...data, date: today }));
      assert.equal((await madrid(movement)).past, true);
      await rejected(repo.updateMovement(user, movement, { ...data, type: "income", category_id: income }));
      await rejected(repo.updateMovement(user, movement, { ...data, splits: [line(foreign, "3")] }));
      await rejected(repo.updateMovement(user, movement, { ...data, amount: "4" }));
      await rejected(repo.updateMovement(other, movement, data), "TransactionNotFound");
      await rejected(repo.deleteMovement(other, movement), "TransactionNotFound");
      const transfer = await run(repo.createTransfer(user, { type: "transfer", amount: "1", description: null, from_account_id: a, splits: [line(b, "1")] }));
      await run(repo.updateMovement(user, transfer, { type: "transfer", amount: "2", description: "Back", from_account_id: b, splits: [line(a, "2")] }));
      const turned = await run(transactions.findById(user, transfer));
      assert.deepEqual([turned?.from_account?.id, turned?.splits[0]?.account.id, turned?.amount], [b, a, "2.00"]);
      await rejected(repo.updateMovement(user, transfer, { type: "transfer", amount: "2", description: null, from_account_id: a, splits: [line(a, "2")] }));
      for (const id of [movement, transfer]) await run(repo.deleteMovement(user, id));
      assert.equal(await run(transactions.findById(user, movement)), null);
      assert.equal((await client`SELECT count(*)::int AS n FROM transactions_splits WHERE transaction_id IN (${movement}, ${transfer})`)[0]!.n, 0);
      await rejected(repo.deleteMovement(user, movement), "TransactionNotFound");
    });
    const one = async (kind: "debt" | "income", source: string, month?: string) =>
      Schema.decodeUnknownSync(SourceDto)((await run(repo.list(user, kind, source, month)))[0]);
    const completed = (amount: string) => ({ amount, splits: [{ account_id: a, amount, state: "Completed" as const }] });
    // Moves every movement of a source registered this month into an earlier one.
    const backdate = (source: string, months: number) => client`UPDATE transactions
      SET created_at = date_trunc('month', now() AT TIME ZONE 'Europe/Madrid') - make_interval(months => ${months}) + interval '14 days'
      WHERE debt_id = ${source} AND to_char(created_at AT TIME ZONE 'Europe/Madrid', 'YYYY-MM') = ${currentMonth()}`;
    const month = currentMonth(), loan = { ...base, category_id: expense };
    await t.test("a rate fixes the interest part of each payment; changing it leaves past payments alone", async () => {
      await rejected(repo.save(user, "debt", { ...loan, amount: "50.00", capital: "10000", interest_rate: "6" }));
      const debt = await run(repo.save(user, "debt", { ...loan, amount: "500.00", capital: "10000", interest_rate: "6" }));
      const pay = async (input = {}) => (await run(transactions.findById(user, await run(repo.accrue(user, "debt", debt, input)))))!;
      assert.equal((await pay()).interest_amount, "50.00");
      assert.equal((await one("debt", debt)).remaining_amount, "9550.00");
      // A second payment in the same month carries no interest: all of it lowers the capital.
      const extra = await pay({ amount: "1000.00" });
      assert.deepEqual([extra.interest_amount, (await one("debt", debt)).remaining_amount], ["0.00", "8550.00"]);
      await backdate(debt, 1);
      assert.equal((await pay()).interest_amount, "42.75");
      let data = await one("debt", debt);
      assert.deepEqual([data.remaining_amount, data.interest_paid, data.accrued_amount, data.interest_rate, data.payment_type],
        ["8092.75", "92.75", "2000.00", "6.00", "installments"]);
      await run(repo.save(user, "debt", { interest_rate: "3" }, debt));
      data = await one("debt", debt);
      assert.deepEqual([data.remaining_amount, data.interest_paid, data.next_interest], ["8092.75", "92.75", "20.23"]);
      await backdate(debt, 1);
      assert.equal((await pay()).interest_amount, "20.23");
      assert.equal((await one("debt", debt)).remaining_amount, "7612.98");
    });
    await t.test("editing a debt payment keeps its interest, covers it and cannot pay past the debt; deleting it brings the capital back", async () => {
      const edit = (id: string, amount: string) => repo.updateMovement(user, id, { type: "expense", description: "Loan", category_id: null, ...completed(amount) });
      const debt = await run(repo.save(user, "debt", { ...loan, amount: "100.00", capital: "1000", interest_rate: "12" }));
      const payment = await run(repo.accrue(user, "debt", debt, {}));
      await run(edit(payment, "210.00"));
      const data = await run(transactions.findById(user, payment));
      assert.deepEqual([data?.interest_amount, data?.debt_id, (await one("debt", debt)).remaining_amount], ["10.00", debt, "800.00"]);
      await rejected(edit(payment, "9.99"));
      await rejected(edit(payment, "1010.01"));
      await run(edit(payment, "1010.00"));
      assert.equal((await one("debt", debt)).remaining_amount, "0.00");
      await run(repo.deleteMovement(user, payment));
      assert.equal((await one("debt", debt)).remaining_amount, "1000.00");
      const fixed = await run(repo.save(user, "debt", { ...loan, amount: "40.00", capital: "100", interests: "10" }));
      const first = await run(repo.accrue(user, "debt", fixed, {}));
      await run(repo.accrue(user, "debt", fixed, {}));
      await rejected(edit(first, "70.01"));
      await run(edit(first, "70.00"));
      assert.equal((await one("debt", fixed)).payoff_amount, "0.00");
    });
    await t.test("a rate debt projects its installments and cannot be paid past what settles it", async () => {
      const debt = await run(repo.save(user, "debt", { ...loan, amount: "400.00", capital: "1200", interest_rate: "12" }));
      const data = await one("debt", debt);
      assert.deepEqual([data.installments_left, data.interest_total, data.total_amount, data.end_month, data.next_interest, data.payoff_amount],
        [4, "24.56", "1224.56", monthAt(monthIndex(month) + 3), "12.00", "1212.00"]);
      const last = await run(repo.save(user, "debt", { ...loan, amount: "500.00", capital: "300", interest_rate: "6" }));
      await rejected(repo.accrue(user, "debt", last, { amount: "400.00" }));
      const movement = await run(transactions.findById(user, await run(repo.accrue(user, "debt", last, {}))));
      assert.deepEqual([movement?.amount, movement?.interest_amount], ["301.50", "1.50"]);
      const settled = await one("debt", last);
      assert.deepEqual([settled.remaining_amount, settled.installments_left, settled.end_month, settled.payoff_amount], ["0.00", 0, null, "0.00"]);
      await rejected(repo.accrue(user, "debt", last, {}));
    });
    await t.test("a debt at maturity compounds until its due date and takes payments in advance", async () => {
      await rejected(repo.save(user, "debt", { ...loan, amount: null, payment_type: "maturity", capital: "6000" }));
      await rejected(repo.save(user, "debt", { ...loan, payment_type: "maturity", capital: "6000", time_limit: "2028-07-15T10:00:00Z" }));
      const debt = await run(repo.save(user, "debt", { ...loan, amount: null, payment_type: "maturity", capital: "6000", interest_rate: "2", time_limit: "2028-07-15T10:00:00Z" }));
      await client`UPDATE debts SET created_at = '2025-07-15T10:00:00Z' WHERE id = ${debt}`;
      let data = await one("debt", debt);
      assert.deepEqual([data.amount, data.payment_type, data.total_amount, data.interest_total, data.end_month, data.installments_left, data.next_interest],
        [null, "maturity", "6367.25", "367.25", "2028-07", 1, null]);
      await run(repo.accrue(user, "debt", debt, completed("1000.00")));
      data = await one("debt", debt);
      assert.deepEqual([data.remaining_amount, data.installments_left, data.payoff_amount], ["5367.25", 1, "5367.25"]);
      await rejected(repo.accrue(user, "debt", debt, { amount: "5367.26" }));
      // Without an amount it takes everything that is left.
      const rest = await run(transactions.findById(user, await run(repo.accrue(user, "debt", debt, {}))));
      assert.deepEqual([rest?.amount, rest?.interest_amount], ["5367.25", null]);
      const plain = await run(repo.save(user, "debt", { ...loan, amount: null, payment_type: "maturity", capital: "2000", time_limit: "2028-07-15T10:00:00Z" }));
      assert.equal((await one("debt", plain)).total_amount, "2000.00");
    });
    await t.test("sources report what a month moved and their monthly history", async () => {
      const source = await run(repo.save(user, "income", { name: "Salary", amount: "2140", account_id: a, category_id: income, is_active: true }));
      const [october, november, december, madridJanuary] = [
        await run(repo.accrue(user, "income", source, completed("2140.00"))), await run(repo.accrue(user, "income", source, completed("3980.00"))),
        await run(repo.accrue(user, "income", source, {})), await run(repo.accrue(user, "income", source, completed("10.00")))];
      // 23:30 UTC on 31 December is already 1 January in Madrid.
      for (const [movement, at] of [[october, "2026-10-28T10:00:00Z"], [november, "2026-11-28T10:00:00Z"], [december, "2026-12-28T10:00:00Z"], [madridJanuary, "2026-12-31T23:30:00Z"]] as const) {
        await client`UPDATE transactions SET created_at = ${at} WHERE id = ${movement}`;
      }
      const figures = async (at: string) => { const d = await one("income", source, at); return [d.month_accrued_amount, d.month_settled_amount, d.accrued_amount, d.pending_amount, d.total_amount]; };
      assert.deepEqual(await figures("2026-11"), ["3980.00", "3980.00", "8270.00", "2140.00", null]);
      assert.deepEqual(await figures("2026-12"), ["2140.00", "0.00", "8270.00", "2140.00", null]);
      assert.deepEqual(await figures("2026-09"), ["0.00", "0.00", "8270.00", "2140.00", null]);
      const points = await run(repo.history(user, "income", source));
      assert.deepEqual(points, [
        { month: "2026-10", accrued: "2140.00", settled: "2140.00", interest: "0.00" },
        { month: "2026-11", accrued: "3980.00", settled: "3980.00", interest: "0.00" },
        { month: "2026-12", accrued: "2140.00", settled: "0.00", interest: "0.00" },
        { month: "2027-01", accrued: "10.00", settled: "10.00", interest: "0.00" },
      ]);
      assert.deepEqual(await run(repo.history(other, "income", source)), []);
      assert.deepEqual(await run(repo.history(user, "debt", source)), []);
      const empty = await run(repo.save(user, "income", { name: "New", amount: "1", account_id: a, category_id: income, is_active: true }));
      assert.deepEqual(await run(repo.history(user, "income", empty)), []);
      // The interest of a month adds up the interest part of its payments.
      const debt = await run(repo.save(user, "debt", { ...loan, amount: "500.00", capital: "10000", interest_rate: "6" }));
      await run(repo.accrue(user, "debt", debt, {}));
      await run(repo.accrue(user, "debt", debt, { amount: "1000.00" }));
      assert.deepEqual(await run(repo.history(user, "debt", debt)), [{ month, accrued: "1500.00", settled: "0.00", interest: "50.00" }]);
    });
    await t.test("the plan of an income creates, updates and removes its pending movements, and never touches what is done", async () => {
      const [c, trip, house, goal, cap] = [id(13), id(63), id(64), id(65), id(66)];
      await client`INSERT INTO budgets VALUES (${trip}, ${user}, 'Japan', 'saving'), (${house}, ${user}, 'House', 'saving'), (${goal}, ${user}, 'Trip', 'saving'), (${cap}, ${user}, 'Food', 'spending')`;
      const source = await run(repo.save(user, "income", { name: "Pay", amount: "2000", account_id: a, category_id: income, is_active: true }));
      const get = async (one = source) => Schema.decodeUnknownSync(SourceDto)((await run(repo.list(user, "income", one)))[0]);
      const part = (budget_id: string, amount: string) => ({ budget_id, amount });
      const plan = {
        amount: null as string | null, stay: [part(goal, "100.00")],
        transfers: [{ account_id: b, amount: "400.00", goals: [part(trip, "200.00")] }, { account_id: c, amount: "300.00", goals: [] }],
        budgets: [part(cap, "650.00")],
      };
      const lines = async (movement: string) => (await run(transactions.findById(user, movement)))!.splits
        .map((s) => `${s.account.id === a ? "a" : s.account.id === b ? "b" : "c"} ${s.amount.replace("-", "")} ${s.budget?.name ?? "-"} ${s.state}`).sort();
      assert.equal((await get()).plan, null);
      await run(repo.savePlan(user, source, plan));
      let now = await get();
      const { amount: _amount, ...stored } = plan;
      assert.deepEqual(now.plan, { ...stored, month: { amount: null, income: null, transfers: [] } });
      assert.equal(now.transaction_count, 0);

      // One payment with what stays inside, plus one transfer per account; asking again repeats nothing.
      await run(repo.createPlanMovements(user, source));
      await run(repo.createPlanMovements(user, source));
      now = await get();
      const paid = now.plan!.month.income!, moves = () => now.plan!.month.transfers;
      assert.deepEqual([now.transaction_count, now.pending_amount, paid.state, paid.made], [1, "2000.00", "Pending", true]);
      assert.deepEqual(await lines(paid.id), ["a 100.00 Trip Pending", "a 1900.00 - Pending"]);
      assert.deepEqual(moves().map((m) => [m.account_id, m.state]), [[b, "Pending"], [c, "Pending"]]);
      const [toB, toC] = moves().map((m) => m.id) as [string, string];
      assert.deepEqual(await lines(toB), ["b 200.00 - Pending", "b 200.00 Japan Pending"]);

      // Once made, a transfer is settled whole and closed; the pending ones follow the plan.
      await run(repo.settle(user, toB, [{ account_id: b, amount: "200", budget_id: trip, state: "Completed" }, { account_id: b, amount: "200", state: "Completed" }]));
      await rejected(repo.settle(user, toC, [{ account_id: a, amount: "300", state: "Completed" }]));
      await rejected(repo.savePlan(user, source, { ...plan, transfers: [plan.transfers[1]!] }));
      await run(repo.savePlan(user, source, { ...plan, amount: "2100.00", stay: [part(goal, "150.00")], transfers: [plan.transfers[0]!, { account_id: c, amount: "350.00", goals: [part(house, "350.00")] }] }));
      assert.deepEqual(await lines(paid.id), ["a 150.00 Trip Pending", "a 1950.00 - Pending"]);
      assert.deepEqual(await lines(toC), ["c 350.00 House Pending"]);
      assert.deepEqual(await lines(toB), ["b 200.00 - Completed", "b 200.00 Japan Completed"]);

      // A plan that exceeds what arrives is kept, but moves nothing until it fits.
      await run(repo.savePlan(user, source, { ...plan, amount: "500.00" }));
      assert.deepEqual(await lines(toC), ["c 350.00 House Pending"]);
      await rejected(repo.createPlanMovements(user, source));
      await run(repo.savePlan(user, source, { ...plan, transfers: [plan.transfers[0]!] }));
      now = await get();
      assert.deepEqual(moves().map((m) => [m.id, m.state]), [[toB, "Completed"]]);
      assert.equal(await run(transactions.findById(user, toC)), null);

      // Undoing leaves what is done, and what is deleted elsewhere disappears from the plan.
      await run(repo.deletePlanMovements(user, source));
      now = await get();
      assert.deepEqual([now.transaction_count, now.plan!.month.income, moves().length], [0, null, 1]);
      await client`DELETE FROM budgets WHERE id = ${trip}`;
      await run(repo.deleteMovement(user, toB));
      now = await get();
      assert.deepEqual([now.plan!.transfers[0]!.goals, moves()], [[], []]);

      // Already received by hand: the payment is not repeated, it only learns its goals.
      const received = await run(repo.accrue(user, "income", source, { amount: "1800.00", splits: [{ account_id: a, amount: "1800.00", state: "Completed" }] }));
      await run(repo.createPlanMovements(user, source));
      now = await get();
      assert.deepEqual([now.transaction_count, now.plan!.month.income], [1, { id: received, state: "Completed", made: false }]);
      assert.deepEqual(await lines(received), ["a 100.00 Trip Completed", "a 1700.00 - Completed"]);

      // Arriving at the account of a transfer leaves the transfer out, and its goals stay there.
      await run(repo.save(user, "income", { account_id: b }, source));
      now = await get();
      assert.deepEqual([now.plan!.transfers, moves()], [[], []]);

      // Another month starts with the same plan and no movements.
      await client`UPDATE incomes SET plan = jsonb_set(plan, '{month,key}', '"2020-01"') WHERE id = ${source}`;
      assert.deepEqual((await get()).plan!.month, { amount: null, income: null, transfers: [] });

      for (const bad of [{ transfers: [{ account_id: foreign, amount: "1", goals: [] }] }, { transfers: [{ account_id: b, amount: "1", goals: [] }] },
        { stay: [part(foreignGoal, "1")] }, { stay: [part(cap, "1")], budgets: [] }, { budgets: [part(house, "1")] }]) {
        await rejected(repo.savePlan(user, source, { amount: null, stay: [], transfers: [], budgets: [], ...bad }));
      }
      for (const call of [repo.savePlan(other, source, plan), repo.createPlanMovements(other, source), repo.deletePlanMovements(other, source)]) await rejected(call, "SourceNotFound");
      await run(repo.save(user, "income", { is_active: false }, source));
      await rejected(repo.createPlanMovements(user, source));
    });
  } finally { await client.end(); }
});
