import assert from "node:assert/strict";
import test from "node:test";
import { Effect, Schema } from "effect";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { DatabaseService } from "@/db/db.service.js";
import { BudgetDto } from "@finex/shared/budgets/budgets.schema.js";
import { BudgetRepository } from "./budgets.repository.js";
import { BudgetRepositoryPostgresLayer } from "./budgets.repository.postgres.js";
import { budgetDto } from "./budgets.service.js";

test(
  "Postgres budgets compute progress from linked lines, by period and direction",
  { skip: !process.env.TRANSACTIONS_TEST_DATABASE_URL },
  async (t) => {
    const client = postgres(process.env.TRANSACTIONS_TEST_DATABASE_URL!, {
      max: 1,
    });
    const id = (n: number) =>
      `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
    const user = id(1),
      other = id(2),
      a = id(10),
      b = id(11),
      foreign = id(12);
    try {
      await client.unsafe(`
   CREATE TEMP TABLE accounts (id uuid PRIMARY KEY, user_id uuid);
   CREATE TEMP TABLE transactions (id uuid PRIMARY KEY, user_id uuid, type text, category_id uuid, "from" uuid, created_at timestamptz);
   CREATE TEMP TABLE transactions_splits (id uuid PRIMARY KEY, transaction_id uuid, account_id uuid, amount numeric(12,2), state text, budget_id uuid);
   CREATE TEMP TABLE budgets (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, name text, direction text DEFAULT 'spending', limit_amount numeric(12,2), period text, period_anchor date NOT NULL DEFAULT '2026-01-01', created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
  `);
      await client`INSERT INTO accounts VALUES (${a}, ${user}), (${b}, ${user}), (${foreign}, ${other})`;
      const run = <A, E>(effect: Effect.Effect<A, E, BudgetRepository>) =>
        Effect.runPromise(
          effect.pipe(
            Effect.provide(BudgetRepositoryPostgresLayer),
            Effect.provideService(DatabaseService, drizzle(client)),
          ),
        );
      const repo = await run(BudgetRepository);
      const create = (
        name: string,
        direction: "spending" | "saving",
        period: "monthly" | "quarterly" | "yearly" | null,
      ) =>
        Effect.runPromise(
          repo.create(user, { name, direction, limit_amount: "1", period }),
        );
      const monthly = await create("Food", "spending", "monthly");
      const quarterly = await create("Quarter", "spending", "quarterly");
      const goal = await create("Trip", "saving", null);
      let n = 100;
      const line = async (
        type: string,
        date: string,
        budget: string | null,
        amount: string,
        state = "Completed",
        account = a,
        owner = user,
      ) => {
        const tx = id(n++);
        await client`INSERT INTO transactions VALUES (${tx}, ${owner}, ${type}, ${id(20)}, NULL, ${date})`;
        await client`INSERT INTO transactions_splits VALUES (${id(n++)}, ${tx}, ${account}, ${amount}, ${state}, ${budget})`;
      };
      await line("expense", "2026-10-19T12:00:00Z", monthly.id, "0.10");
      await line("expense", "2026-10-19T12:00:00Z", monthly.id, "0.20", "Completed", b);
      await line("expense", "2026-10-19T12:00:00Z", monthly.id, "0.05", "Pending");
      await line("expense", "2026-10-19T12:00:00Z", null, "9.00"); // same category, not linked
      await line("expense", "2026-10-31T23:00:00Z", monthly.id, "100"); // November in Madrid
      await line("expense", "2026-09-30T22:00:00Z", monthly.id, "0.01"); // October in Madrid
      await line("expense", "2026-10-19T12:00:00Z", monthly.id, "50", "Completed", foreign); // malformed foreign account
      await line("expense", "2026-10-19T12:00:00Z", monthly.id, "50", "Completed", foreign, other);
      await line("expense", "2026-10-05T12:00:00Z", quarterly.id, "0.80");
      await line("expense", "2026-09-05T12:00:00Z", quarterly.id, "7.00"); // previous quarter
      await line("income", "2025-03-01T12:00:00Z", goal.id, "3.00");
      await line("transfer", "2026-10-01T12:00:00Z", goal.id, "5.00");
      await line("expense", "2026-10-02T12:00:00Z", goal.id, "1.20");
      await line("income", "2026-10-02T12:00:00Z", goal.id, "4.00", "Pending");
      const dayOf = (date: string) => (date.length === 7 ? `${date}-15` : date);
      const one = async (budget: string, month: string, accountId?: string) =>
        (
          await Effect.runPromise(
            repo.list(user, { date: dayOf(month), accountId, id: budget }),
          )
        )[0]!;

      await t.test("monthly cap counts only linked lines of the month, pending apart", async () => {
        const result = await one(monthly.id, "2026-10");
        const dto = Schema.decodeUnknownSync(BudgetDto)(
          budgetDto(result, "2026-10"),
        );
        assert.equal(dto.current, "0.31");
        assert.equal(dto.pending, "0.05");
        assert.equal(dto.remaining, "0.69");
        assert.equal(dto.period, "monthly");
        assert.equal(
          budgetDto(await one(monthly.id, "2026-10", a), "2026-10").current,
          "0.11",
        );
        assert.equal(
          budgetDto(await one(monthly.id, "2026-11"), "2026-11").current,
          "100.00",
        );
        assert.equal(
          budgetDto(await one(monthly.id, "2026-12"), "2026-12").current,
          "0.00",
        );
      });
      await t.test("quarterly cap spans its calendar quarter", async () => {
        for (const month of ["2026-10", "2026-12"])
          assert.equal(
            budgetDto(await one(quarterly.id, month), month).current,
            "0.80",
          );
        assert.equal(
          budgetDto(await one(quarterly.id, "2026-09"), "2026-09").current,
          "7.00",
        );
      });
      await t.test("goal without period adds income and transfers and subtracts expenses of any date", async () => {
        const dto = budgetDto(await one(goal.id, "2026-10"), "2026-10");
        assert.equal(dto.current, "6.80");
        assert.equal(dto.pending, "4.00");
        assert.equal(dto.exceeded, "5.80");
        assert.equal(dto.direction, "saving");
      });
      const history = (budget: string, month: string, periods = 6, owner = user) =>
        Effect.runPromise(repo.history(owner, { id: budget, date: dayOf(month), periods }));
      const sum = (rows: { amount: string }[]) =>
        rows.reduce((total, r) => total + Math.round(Number(r.amount) * 100), 0);
      await t.test("period bounds follow the window of the requested month", async () => {
        const month = await one(monthly.id, "2026-12");
        assert.deepEqual([month.period_start, month.period_end], ["2026-12-01", "2026-12-31"]);
        const quarter = await one(quarterly.id, "2026-11");
        assert.deepEqual([quarter.period_start, quarter.period_end], ["2026-10-01", "2026-12-31"]);
        const never = await one(goal.id, "2026-10");
        assert.deepEqual([never.period_start, never.period_end], [null, null]);
      });
      await t.test("history of a periodic cap is daily, windowed and adds up to current", async () => {
        const rows = await history(monthly.id, "2026-10", 2);
        const points = rows.filter((r) => r.kind === "point");
        // 30 Sep 22:00Z is 1 October in Madrid; pending, unlinked and foreign lines are left out.
        assert.deepEqual(
          points.map((r) => [r.start, r.amount]),
          [["2026-10-01", "-0.01"], ["2026-10-19", "-0.30"]],
        );
        assert.equal(sum(points), -31);
        assert.deepEqual(
          rows.filter((r) => r.kind === "previous").map((r) => [r.start, r.end, r.amount]),
          [["2026-08-01", "2026-08-31", "0"], ["2026-09-01", "2026-09-30", "0"]],
        );
        // 31 Oct 23:00Z lands on 1 November in Madrid, and October becomes a previous period.
        const november = await history(monthly.id, "2026-11", 1);
        assert.deepEqual(
          november.map((r) => [r.kind, r.start, r.amount]),
          [["point", "2026-11-01", "-100.00"], ["previous", "2026-10-01", "-0.31"]],
        );
        assert.equal((await history(monthly.id, "2026-10", 0)).some((r) => r.kind === "previous"), false);
      });
      await t.test("history of a quarterly cap goes back by quarters", async () => {
        const rows = await history(quarterly.id, "2026-11", 1);
        assert.deepEqual(
          rows.map((r) => [r.kind, r.start, r.end, r.amount]),
          [["point", "2026-10-05", null, "-0.80"], ["previous", "2026-07-01", "2026-09-30", "-7.00"]],
        );
      });
      await t.test("history of a goal without period is monthly, complete and has no previous periods", async () => {
        const rows = await history(goal.id, "2026-10");
        assert.deepEqual(
          rows.map((r) => [r.kind, r.start, r.amount]),
          [["point", "2025-03", "3.00"], ["point", "2026-10", "3.80"]],
        );
        assert.equal(sum(rows), 680);
        assert.deepEqual(await history(goal.id, "2026-10", 6, other), []);
      });
      await t.test("periods count from the anchor, both ways, and keep its day after a shorter month", async () => {
        const bounds = async (anchor: string, period: "monthly" | "quarterly" | "yearly", date: string) => {
          await Effect.runPromise(repo.update(user, monthly.id, { period, period_anchor: anchor }));
          const row = await one(monthly.id, date);
          return [row.period_start, row.period_end];
        };
        for (const [anchor, period, date, start, end] of [
          ["2026-11-25", "monthly", "2026-12-24", "2026-11-25", "2026-12-24"],
          ["2026-11-25", "monthly", "2026-12-25", "2026-12-25", "2027-01-24"],
          ["2026-11-25", "monthly", "2026-10-24", "2026-09-25", "2026-10-24"],
          ["2026-01-31", "monthly", "2026-02-27", "2026-01-31", "2026-02-27"],
          ["2026-01-31", "monthly", "2026-02-28", "2026-02-28", "2026-03-30"],
          ["2026-01-31", "monthly", "2026-03-31", "2026-03-31", "2026-04-29"],
          ["2026-11-25", "quarterly", "2027-02-24", "2026-11-25", "2027-02-24"],
          ["2026-11-25", "quarterly", "2026-11-24", "2026-08-25", "2026-11-24"],
          ["2026-11-25", "yearly", "2026-11-24", "2025-11-25", "2026-11-24"],
          ["2024-02-29", "yearly", "2026-03-01", "2026-02-28", "2027-02-27"],
        ] as const)
          assert.deepEqual(await bounds(anchor, period, date), [start, end], `${anchor} ${period} ${date}`);
        await bounds("2026-10-19", "monthly", "2026-10-19");
        // The 0.01 of 1 October falls before the new start; the history is cut again from it.
        assert.equal(budgetDto(await one(monthly.id, "2026-10-19"), "2026-10").current, "100.30");
        assert.deepEqual(
          (await history(monthly.id, "2026-10-19", 1)).filter((r) => r.kind === "previous"),
          [{ kind: "previous", start: "2026-09-19", end: "2026-10-18", amount: "-0.01" }],
        );
      });
      await t.test("resetting moves every cap of the user and nothing else", async () => {
        assert.equal(await Effect.runPromise(repo.resetAll(other, "2026-12-24")), 0);
        assert.equal(await Effect.runPromise(repo.resetAll(user, "2026-12-24")), 2);
        assert.equal((await one(monthly.id, "2026-12-24")).period_start, "2026-12-24");
        assert.equal((await one(quarterly.id, "2026-12-24")).period_end, "2027-03-23");
        assert.equal((await one(goal.id, "2026-12-24")).period_anchor, "2026-01-01");
      });
      await t.test("direction filter, ownership, update and delete", async () => {
        const goals = await Effect.runPromise(
          repo.list(user, { date: "2026-10-15", direction: "saving" }),
        );
        assert.deepEqual(
          goals.map((g) => g.id),
          [goal.id],
        );
        assert.equal(
          (await Effect.runPromise(repo.list(other, { date: "2026-10-15" })))
            .length,
          0,
        );
        assert.equal(
          await Effect.runPromise(
            repo.update(other, goal.id, { limit_amount: "2" }),
          ),
          null,
        );
        assert.equal(
          (await Effect.runPromise(
            repo.update(user, goal.id, { limit_amount: "2", period: "yearly" }),
          ))!.limit_amount,
          "2.00",
        );
        assert.equal(await Effect.runPromise(repo.ownsAccount(user, foreign)), false);
        assert.equal(await Effect.runPromise(repo.delete(user, goal.id)), true);
      });
    } finally {
      await client.end();
    }
  },
);
