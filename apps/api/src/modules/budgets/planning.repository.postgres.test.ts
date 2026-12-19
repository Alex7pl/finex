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
   CREATE TEMP TABLE budgets (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, name text, direction text DEFAULT 'spending', limit_amount numeric(12,2), period text, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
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
      const one = async (budget: string, month: string, accountId?: string) =>
        (
          await Effect.runPromise(
            repo.list(user, { month, accountId, id: budget }),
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
      await t.test("direction filter, ownership, update and delete", async () => {
        const goals = await Effect.runPromise(
          repo.list(user, { month: "2026-10", direction: "saving" }),
        );
        assert.deepEqual(
          goals.map((g) => g.id),
          [goal.id],
        );
        assert.equal(
          (await Effect.runPromise(repo.list(other, { month: "2026-10" })))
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
