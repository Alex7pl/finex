import assert from "node:assert/strict";
import test from "node:test";
import { debtInput, debtPatch, incomePatch, movementInput, accrualInput, createMovementInput, incomePlanInput, transferInput } from "./ledger.validation.js";
const account = "00000000-0000-4000-8000-000000000001";
test("movement writes require exact positive allocations and reject source forgery and removed types", () => {
  const base = { type: "income", amount: "0.30", splits: [{ account_id: account, amount: "0.10" }, { account_id: account, amount: "0.20" }] };
  assert.equal(movementInput.safeParse(base).success, true);
  assert.equal(movementInput.parse(base).splits[0]!.budget_id, null);
  assert.equal(movementInput.parse({ ...base, splits: [{ account_id: account, amount: "0.30", budget_id: account }] }).splits[0]!.budget_id, account);
  assert.equal(movementInput.safeParse({ ...base, splits: [{ account_id: account, amount: "0.30", budget_id: "nope" }] }).success, false);
  for (const change of [ { amount: "0.31" }, { amount: "-0.30" }, { amount: "0" }, { type: "Fixed_income" },
    { type: "Variable_expense" }, { type: "transfer" }, { debt_id: account }, { income_id: account },
    { splits: [] }, { splits: [{ account_id: account, amount: "0.30", state: "Unknown" }] } ]) {
    assert.equal(movementInput.safeParse({ ...base, ...change }).success, false);
  }
});
test("transfers require one origin, other destinations adding up to the amount, and no category", () => {
  const other = "00000000-0000-4000-8000-000000000002", third = "00000000-0000-4000-8000-000000000003";
  const base = { type: "transfer", amount: "25.50", from_account_id: account, splits: [{ account_id: other, amount: "25.50" }] };
  assert.deepEqual(createMovementInput.parse(base), { ...base, description: null,
    splits: [{ account_id: other, amount: "25.50", budget_id: null, state: "Completed" }] });
  // Two lines on one account, each for a different goal, and still to be made.
  assert.equal(transferInput.safeParse({ ...base, splits: [{ account_id: other, amount: "20", budget_id: third, state: "Pending" }, { account_id: other, amount: "5.50", state: "Pending" }] }).success, true);
  assert.equal(transferInput.safeParse({ ...base, splits: [{ account_id: other, amount: "20", budget_id: third }, { account_id: third, amount: "5.50" }] }).success, true);
  assert.equal(createMovementInput.parse({ type: "expense", amount: "1", splits: [{ account_id: account, amount: "1" }] }).type, "expense");
  for (const change of [ { splits: [{ account_id: account, amount: "25.50" }] }, { amount: "0" }, { amount: "-1" }, { amount: "1.001" },
    { category_id: null }, { category_id: account }, { splits: [] }, { state: "Pending" }, { from: account },
    { from_account_id: "not-a-uuid" }, { to_account_id: other }, { splits: undefined },
    { splits: [{ account_id: other, amount: "25.50", state: "Mixed" }] },
    { splits: [{ account_id: other, amount: "20" }, { account_id: third, amount: "5" }] } ]) {
    assert.equal(transferInput.safeParse({ ...base, ...change }).success, false);
    assert.equal(createMovementInput.safeParse({ ...base, ...change }).success, false);
  }
});
test("a plan names each account, goal and budget once, and its goals fit in their transfer", () => {
  const [other, trip, house, food] = [2, 3, 4, 5].map((n) => `00000000-0000-4000-8000-00000000000${n}`);
  const goal = (budget_id: string | undefined, amount: string) => ({ budget_id, amount });
  const plan = { amount: null, stay: [goal(trip, "10")], transfers: [{ account_id: other, amount: "100", goals: [goal(house, "100.00")] }], budgets: [goal(food, "0")] };
  assert.deepEqual(incomePlanInput.parse(plan), plan);
  // More than what arrives is a plan that still has to be reduced, not a mistake.
  assert.equal(incomePlanInput.safeParse({ ...plan, amount: "1" }).success, true);
  for (const change of [{ amount: "0" }, { amount: undefined }, { stay: [goal(trip, "-1")] }, { stay: [goal(house, "1")] }, { budgets: [goal(trip, "1")] },
    { transfers: [...plan.transfers, { account_id: other, amount: "1", goals: [] }] },
    { transfers: [{ account_id: other, amount: "99.99", goals: [goal(house, "100")] }] }]) {
    assert.equal(incomePlanInput.safeParse({ ...plan, ...change }).success, false);
  }
});
test("sources and accruals accept unlimited debts and variable amounts without scheduling metadata", () => {
  assert.equal(debtInput.safeParse({ name: "Rent", amount: "850", account_id: account }).success, true);
  assert.equal(accrualInput.safeParse({ amount: "860" }).success, true);
  for (const amount of ["0", "-1", "1.001", "10000000000"]) assert.equal(accrualInput.safeParse({ amount }).success, false);
  assert.equal(accrualInput.safeParse({ cycle: "monthly" }).success, false);
});

test("source PATCH preserves omitted account, activity, category, capital and interest fields", () => {
  for (const schema of [debtPatch, incomePatch]) {
    assert.deepEqual(schema.parse({ amount: "100" }), { amount: "100" });
    assert.deepEqual(schema.parse({ is_active: false }), { is_active: false });
    assert.equal(schema.safeParse({}).success, false);
  }
  assert.deepEqual(debtPatch.parse({ capital: null, interests: null }), { capital: null, interests: null });
});

test("debt terms: maturity has no quota, a rate needs capital and a quota above one month of interest", () => {
  const base = { name: "Loan", account_id: account };
  const maturity = { ...base, payment_type: "maturity", capital: "6000", time_limit: "2028-07-15T00:00:00Z" };
  assert.equal(debtInput.parse(maturity).amount, null);
  assert.equal(debtInput.safeParse({ ...maturity, interest_rate: "2" }).success, true);
  for (const change of [{ amount: "100" }, { capital: null }, { time_limit: null }]) {
    assert.equal(debtInput.safeParse({ ...maturity, ...change }).success, false);
  }
  const rate = { ...base, amount: "500", capital: "10000", interest_rate: "6" };
  assert.equal(debtInput.safeParse(rate).success, true);
  assert.equal(debtInput.safeParse({ ...rate, amount: "900", interest_rate: "100" }).success, true);
  for (const change of [{ amount: null }, { capital: null }, { interests: "100" }, { amount: "50" }, { amount: "50.00", capital: "10000" },
    { interest_rate: "0" }, { interest_rate: "100.01" }, { interest_rate: "6.555" }, { interest_rate: "-1" }, { payment_type: "bullet" }]) {
    assert.equal(debtInput.safeParse({ ...rate, ...change }).success, false);
  }
  // Open-ended: a quota and nothing else.
  assert.equal(debtInput.safeParse({ ...base, amount: "850", interest_rate: "6" }).success, false);
  assert.equal(debtInput.safeParse({ ...base }).success, false);
  assert.deepEqual(debtPatch.parse({ interest_rate: "3" }), { interest_rate: "3" });
  assert.deepEqual(debtPatch.parse({ amount: null, payment_type: "maturity" }), { amount: null, payment_type: "maturity" });
});
