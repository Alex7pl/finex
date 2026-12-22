import assert from "node:assert/strict";
import test from "node:test";
import { Effect, Schema } from "effect";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { DatabaseService } from "@/db/db.service.js";
import { CurrentUser } from "@/runtime/request-context.js";
import {
  HistoryBalance,
  UpdatedAccount,
} from "@finex/shared/accounts/accounts.schema.js";
import { AccountRepository } from "./accounts.repository.js";
import { AccountRepositoryPostgresLayer } from "./accounts.repository.postgres.js";
import { getAccountById, getHistoryBalance, updateAccount } from "./accounts.service.js";

const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const user = { id: id(1), email: "user@example.com" };
test("account reads validate dates and ownership before exposing detail or history", async () => {
  let historyCalls = 0;
  const repo: typeof AccountRepository.Service = {
    getUserAccounts: () => Effect.succeed([]),
    getAccountById: (owner) => {
      assert.equal(owner, user.id);
      return Effect.succeed(null);
    },
    getHistoryBalance: () => {
      historyCalls++;
      return Effect.die("Not expected");
    },
    createAccount: () => Effect.die("Not expected"),
    updateAccount: () => Effect.succeed(false),
    deleteAccount: () => Effect.die("Not expected"),
  };
  const run = <A, E>(
    effect: Effect.Effect<A, E, CurrentUser | AccountRepository>,
  ) =>
    Effect.runPromise(
      effect.pipe(
        Effect.provideService(CurrentUser, user),
        Effect.provideService(AccountRepository, repo),
        Effect.either,
      ),
    );
  const missing = await run(getAccountById(id(10)));
  assert.equal(missing._tag, "Left");
  if (missing._tag === "Left")
    assert.equal(missing.left._tag, "AccountNotFound");
  for (const query of [
    {},
    { dateFrom: "2026-10-01", dateTo: "2026-11-01" },
    { dateFrom: "2026-11-01T00:00:00Z", dateTo: "2026-10-01T00:00:00Z" },
    { dateFrom: "2020-01-01T00:00:00Z", dateTo: "2026-01-01T00:00:00Z" },
  ]) {
    const invalid = await run(getHistoryBalance(query));
    assert.equal(invalid._tag, "Left");
    if (invalid._tag === "Left")
      assert.equal(invalid.left._tag, "ValidationError");
  }
  // The balance and empty updates are refused; someone else's account is not found.
  for (const input of [{}, { balance: "1" }, { name: " " }, { color: "red" }]) {
    const invalid = await run(updateAccount(id(10), input));
    assert.equal(invalid._tag === "Left" && invalid.left._tag, "ValidationError");
  }
  const unowned = await run(updateAccount(id(10), { name: "Mine" }));
  assert.equal(unowned._tag === "Left" && unowned.left._tag, "AccountNotFound");
  const foreign = await run(
    getHistoryBalance({
      dateFrom: "2026-10-01T00:00:00Z",
      dateTo: "2026-11-01T00:00:00Z",
      accountId: id(12),
    }),
  );
  assert.equal(foreign._tag, "Left");
  if (foreign._tag === "Left")
    assert.equal(foreign.left._tag, "AccountNotFound");
  assert.equal(historyCalls, 0);
});

test(
  "Postgres dashboard balances exclude pending, offset internal transfers once and share transaction ownership",
  {
    skip: !process.env.TRANSACTIONS_TEST_DATABASE_URL,
  },
  async () => {
    const client = postgres(process.env.TRANSACTIONS_TEST_DATABASE_URL!, {
      max: 1,
    });
    const a = id(10),
      b = id(11),
      foreign = id(12),
      unused = id(13),
      other = id(2);
    try {
      await client.unsafe(`
      CREATE TEMP TABLE accounts (id uuid PRIMARY KEY, user_id uuid, name text, color text,
        annual_interest_rate numeric(5,2), interest_payment_rate numeric(5,2), updated_at timestamptz);
      CREATE TEMP TABLE transactions (id uuid PRIMARY KEY, user_id uuid, type text, "from" uuid,
        created_at timestamptz, category_id uuid);
      CREATE TEMP TABLE categories (id uuid PRIMARY KEY, user_id uuid, name text, color text, emoji text);
      CREATE TEMP TABLE transactions_splits (id uuid PRIMARY KEY, transaction_id uuid, account_id uuid REFERENCES accounts(id) ON DELETE RESTRICT,
        amount numeric(12,2), state text);
    `);
      await client`INSERT INTO accounts (id,user_id,name) VALUES (${a},${user.id},'Main'), (${b},${user.id},'Savings'), (${foreign},${other},'Private')`;
      await client`INSERT INTO transactions VALUES
      (${id(20)}, ${user.id}, 'income', null, '2026-09-30T21:00:00Z'),
      (${id(21)}, ${user.id}, 'income', null, '2026-10-01T00:00:00Z'),
      (${id(22)}, ${user.id}, 'expense', null, '2026-10-02T12:00:00Z'),
      (${id(23)}, ${user.id}, 'transfer', ${a}, '2026-10-03T12:00:00Z'),
      (${id(24)}, ${other}, 'income', null, '2026-10-03T12:00:00Z'),
      (${id(25)}, ${user.id}, 'expense', ${foreign}, '2026-10-03T12:00:00Z'),
      (${id(26)}, ${user.id}, 'expense', null, '2026-10-03T12:00:00Z')`;
      await client`INSERT INTO transactions_splits VALUES
      (${id(30)},${id(20)},${a},1000,'Completed'),
      (${id(31)},${id(21)},${a},100,'Completed'),
      (${id(32)},${id(22)},${a},60,'Completed'),
      (${id(33)},${id(22)},${a},40,'Pending'),
      (${id(34)},${id(23)},${b},300,'Completed'),
      (${id(35)},${id(23)},${b},200,'Pending'),
      (${id(36)},${id(24)},${a},9000,'Completed'),
      (${id(37)},${id(25)},${a},900,'Completed'),
      (${id(38)},${id(26)},${a},800,'Completed'),
      (${id(39)},${id(26)},${foreign},100,'Completed')`;
      await client`INSERT INTO categories VALUES (${id(40)},${user.id},'Food','#24505a',null), (${id(41)},${other},'Private',null,null)`;
      await client`UPDATE transactions SET category_id = ${id(40)} WHERE id = ${id(22)}`;
      const run = <A, E>(effect: Effect.Effect<A, E, AccountRepository>) =>
        Effect.runPromise(
          effect.pipe(
            Effect.provide(AccountRepositoryPostgresLayer),
            Effect.provideService(DatabaseService, drizzle(client)),
          ),
        );
      const accounts = Schema.decodeUnknownSync(Schema.Array(UpdatedAccount))(
        await run(
          Effect.flatMap(AccountRepository, (repo) =>
            repo.getUserAccounts(user.id),
          ),
        ),
      );
      assert.equal(
        accounts.find((account) => account.id === a)?.balance,
        "740.00",
      );
      assert.equal(
        accounts.find((account) => account.id === b)?.balance,
        "300.00",
      );
      assert.equal(accounts[0]?.annual_interest_rate, null);
      assert.equal(
        await run(
          Effect.flatMap(AccountRepository, (repo) =>
            repo.getAccountById(other, a),
          ),
        ),
        null,
      );
      const history = (owner: string, accountId?: string) =>
        run(
          Effect.flatMap(AccountRepository, (repo) =>
            repo.getHistoryBalance(
              owner,
              "2026-09-30T22:00:00Z",
              "2026-10-31T23:00:00Z",
              "day",
              accountId,
            ),
          ),
        );
      const consolidated = Schema.decodeUnknownSync(HistoryBalance)(
        await history(user.id),
      );
      assert.equal(consolidated.total_balance, "1040.00");
      assert.equal(consolidated.initial_balance, "1000.00");
      assert.equal(consolidated.income, "100.00");
      assert.equal(consolidated.expenses, "60.00");
      assert.equal(consolidated.history.length, 31);
      assert.equal(consolidated.history.at(-1)?.acumulated_balance, "1040.00");
      assert.equal((await history(user.id, a)).total_balance, "740.00");
      assert.equal((await history(user.id, b)).total_balance, "300.00");
      // Only the completed line of the Food expense counts; the pending one does not.
      const food = { category_id: id(40), name: "Food", color: "#24505a", emoji: null };
      assert.deepEqual(consolidated.expenses_by_category, [{ ...food, amount: "60.00", count: 1 }]);
      const empty = await history(id(99));
      assert.equal(empty.total_balance, "0.00");
      assert.equal(empty.income, "0.00");
      assert.equal(empty.history.length, 31);
      assert.deepEqual(empty.expenses_by_category, []);
      // Someone else's category reads as no category; a split expense counts once, by account when scoped.
      await client`INSERT INTO transactions VALUES
      (${id(27)}, ${user.id}, 'expense', null, '2026-10-05T12:00:00Z', ${id(41)}),
      (${id(28)}, ${user.id}, 'expense', null, '2026-10-06T12:00:00Z', ${id(40)}),
      (${id(29)}, ${user.id}, 'expense', null, '2026-09-29T12:00:00Z', ${id(40)})`;
      await client`INSERT INTO transactions_splits VALUES
      (${id(50)},${id(27)},${a},12,'Completed'),
      (${id(51)},${id(28)},${a},30,'Completed'),
      (${id(52)},${id(28)},${b},20,'Completed'),
      (${id(53)},${id(29)},${a},5,'Completed')`;
      const none = { category_id: null, name: null, color: null, emoji: null };
      const grouped = await history(user.id);
      assert.deepEqual(grouped.expenses_by_category, [
        { ...food, amount: "110.00", count: 2 },
        { ...none, amount: "12.00", count: 1 },
      ]);
      assert.equal(grouped.expenses, "122.00");
      assert.deepEqual((await history(user.id, a)).expenses_by_category, [
        { ...food, amount: "90.00", count: 2 },
        { ...none, amount: "12.00", count: 1 },
      ]);
      const update = (owner: string, input: { name?: string; color?: string }) =>
        run(Effect.flatMap(AccountRepository, (repo) => repo.updateAccount(owner, a, input)));
      assert.equal(await update(other, { name: "Stolen" }), false);
      assert.equal(await update(user.id, { name: "Renamed" }), true);
      assert.equal(await update(user.id, { color: "#24505a" }), true);
      const [renamed] = await client`SELECT name, color FROM accounts WHERE id = ${a}`;
      assert.deepEqual([renamed!.name, renamed!.color], ["Renamed", "#24505a"]);
      await client`INSERT INTO accounts (id,user_id,name) VALUES (${unused},${user.id},'Unused')`;
      const remove = (owner: string, accountId: string) =>
        run(
          Effect.flatMap(AccountRepository, (repo) =>
            repo.deleteAccount(owner, accountId).pipe(
              Effect.catchTag("AccountInUse", (error) => Effect.succeed(error._tag)),
            ),
          ),
        );
      assert.equal(await remove(user.id, a), "AccountInUse");
      assert.equal(await remove(other, unused), false);
      assert.equal(await remove(user.id, unused), true);
      assert.equal(await remove(user.id, unused), false);
      assert.equal((await client`SELECT count(*)::int AS n FROM accounts`)[0]!.n, 3);
    } finally {
      await client.end();
    }
  },
);
