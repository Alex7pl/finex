import assert from "node:assert/strict";
import test from "node:test";
import { Effect } from "effect";
import { CurrentUser } from "@/runtime/request-context.js";
import { BudgetRepository, type BudgetSummary } from "./budgets.repository.js";
import {
  budgetDto,
  budgetHistory,
  createBudget,
  listBudgets,
  updateBudget,
  deleteBudget,
} from "./budgets.service.js";
import { dayIn } from "./planning.validation.js";
const id = "00000000-0000-4000-8000-000000000001";
const user = { id, email: "test@example.com" };
const row: BudgetSummary = {
  id,
  user_id: id,
  name: "Food",
  direction: "spending",
  limit_amount: "0.30",
  period: "monthly",
  period_anchor: "2026-01-01",
  net: "-0.10",
  pending_net: "-0.05",
  period_start: "2026-10-01",
  period_end: "2026-10-31",
  created_at: new Date(),
  updated_at: new Date(),
};
const repository: typeof BudgetRepository.Service = {
  list: (owner, { date }) => {
    assert.equal(owner, id);
    assert.match(date, /^\d{4}-\d{2}-\d{2}$/);
    return Effect.succeed([row]);
  },
  history: () => Effect.succeed([]),
  create: () => Effect.succeed(row),
  update: () => Effect.succeed(row),
  resetAll: () => Effect.succeed(1),
  delete: () => Effect.succeed(true),
  ownsAccount: () => Effect.succeed(false),
};
const run = <E>(
  effect: Effect.Effect<unknown, E, CurrentUser | BudgetRepository>,
  repo = repository,
) =>
  Effect.runPromise(
    effect.pipe(
      Effect.provideService(CurrentUser, user),
      Effect.provideService(BudgetRepository, repo),
      Effect.either,
    ),
  );
test("budget uses exact cents and excludes pending from remaining/progress", () => {
  const dto = budgetDto(row, "2026-10");
  assert.equal(dto.remaining, "0.20");
  assert.equal(dto.exceeded, "0.00");
  assert.equal(dto.progress_percent, 33.33);
  assert.equal(
    budgetDto({ ...row, net: "-0.40" }, "2026-10").exceeded,
    "0.10",
  );
  assert.equal(dto.current, "0.10");
  assert.equal(dto.pending, "0.05");
  assert.equal(dto.period_start, "2026-10-01");
  assert.equal(dto.period_end, "2026-10-31");
  // A goal reads the same lines with the opposite sign: income adds, expenses subtract.
  const goal = budgetDto(
    { ...row, direction: "saving", period: null, net: "0.20", pending_net: "0.05", period_start: null, period_end: null },
    "2026-10",
  );
  assert.equal(goal.current, "0.20");
  assert.equal(goal.remaining, "0.10");
  assert.equal(goal.period, null);
});
test("budget accepts explicit month and rejects malformed strict inputs", async () => {
  assert.equal((await run(listBudgets({ month: "2026-10" })))._tag, "Right");
  let asked = "";
  const spy = { ...repository, list: (_: string, { date }: { date: string }) => ((asked = date), Effect.succeed([row])) };
  const exact = await run(listBudgets({ date: "2026-10-05" }), spy);
  assert.equal(asked, "2026-10-05");
  assert.partialDeepStrictEqual(exact._tag === "Right" && exact.right, { month: "2026-10" });
  for (const limit of [
    0.1,
    "0",
    "-1",
    "1.001",
    "1e3",
    "10000000000",
    "01.20",
  ]) {
    const result = await run(createBudget({ name: "Food", limit }));
    assert.equal(result._tag, "Left", String(limit));
  }
  for (const query of [
    { month: "2026-13" },
    { date: "2026-02-30" },
    { month: ["2026-10"] },
    { unknown: true },
  ])
    assert.equal((await run(listBudgets(query)))._tag, "Left");
  assert.equal((await run(updateBudget(id, {})))._tag, "Left");
  // Stored amounts, categories and accounts are no longer part of a budget.
  for (const extra of [
    { current_amount: "5" },
    { category_id: id },
    { account_id: id },
    { about_type: "expense" },
    { direction: "income" },
    { period: "weekly" },
    { period_anchor: "2026-02-30" },
    { period_anchor: "1969-12-31" },
  ])
    assert.equal(
      (await run(createBudget({ name: "Food", limit: "1", ...extra })))._tag,
      "Left",
      JSON.stringify(extra),
    );
  assert.equal(
    (
      await run(
        createBudget({ name: "Trip", limit: "2500", direction: "saving" }),
      )
    )._tag,
    "Right",
  );
});
test("a month stands for today's day in it, or its last one", () => {
  assert.equal(dayIn("2026-12", "2026-12-24"), "2026-12-24");
  assert.equal(dayIn("2026-11", "2026-12-24"), "2026-11-24");
  assert.equal(dayIn("2026-02", "2026-12-31"), "2026-02-28");
});
test("budgets hide another owner's budget", async () => {
  const absent = {
    ...repository,
    list: () => Effect.succeed([]),
    update: () => Effect.succeed(null),
    delete: () => Effect.succeed(false),
  };
  for (const operation of [
    listBudgets({}, id),
    updateBudget(id, { name: "Other" }),
    deleteBudget(id),
  ]) {
    const result = await run(operation, absent);
    assert.equal(result._tag, "Left");
    if (result._tag === "Left")
      assert.equal(result.left._tag, "BudgetNotFound");
  }
});

test("history reports amounts with the sign of the budget and defaults to six periods", async () => {
  let asked = -1;
  const goal = { ...row, direction: "saving" as const, period: null, period_start: null, period_end: null };
  const withHistory = (base: BudgetSummary): typeof BudgetRepository.Service => ({
    ...repository,
    list: () => Effect.succeed([base]),
    history: (_user, { periods }) => {
      asked = periods;
      return Effect.succeed([
        { kind: "point", start: "2026-10-03", end: null, amount: "-20.00" },
        { kind: "previous", start: "2026-09-01", end: "2026-09-30", amount: "0" },
      ]);
    },
  });
  const cap = await run(budgetHistory(id, { month: "2026-10" }), withHistory(row));
  assert.equal(asked, 6);
  assert.deepEqual(cap._tag === "Right" && cap.right, {
    id,
    granularity: "day",
    period_start: "2026-10-01",
    period_end: "2026-10-31",
    points: [{ date: "2026-10-03", amount: "20.00" }],
    previous: [{ start: "2026-09-01", end: "2026-09-30", amount: "0.00" }],
  });
  // The same lines read as a goal: an expense takes away from what was reached.
  const saved = await run(budgetHistory(id, { periods: "0" }), withHistory(goal));
  assert.equal(asked, 0);
  assert.partialDeepStrictEqual(saved._tag === "Right" && saved.right, {
    granularity: "month",
    points: [{ date: "2026-10-03", amount: "-20.00" }],
  });
});
