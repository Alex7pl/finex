import assert from "node:assert/strict";
import test from "node:test";
import { debtFigures, maturityTotal, monthAt, monthIndex, monthlyInterest, projectInstallments, type DebtSums, type DebtTerms } from "@finex/shared/ledger/debt-schedule.js";

const none: DebtSums = { accrued: 0, settled: 0, principal: 0, interest: 0, monthAccrued: 0 };
const terms = (change: Partial<DebtTerms>): DebtTerms => ({
  payment_type: "installments", capital: null, interests: null, rate: null, quota: null,
  created_month: "2026-12", due_month: null, ...change,
});

test("months and monthly interest round to the cent", () => {
  assert.equal(monthAt(monthIndex("2026-12") + 3), "2027-03");
  assert.equal(monthAt(monthIndex("2027-01") - 1), "2026-12");
  assert.equal(monthlyInterest(1_000_000, 6), 5000);
  assert.equal(monthlyInterest(955_000, 6), 4775);
  assert.equal(monthlyInterest(909_775, 3), 2274);
  assert.equal(monthlyInterest(1_000_000, null), 0);
});

test("installments with a rate repeat the quota until nothing is left", () => {
  assert.deepEqual(projectInstallments(120_000, 12, 40_000), { count: 4, interest: 2456, last: 2456, balances: [81_200, 42_012, 2432, 0] });
  // A quota that does not cover the interest never ends; the projection stops instead of looping.
  assert.equal(projectInstallments(1_000_000, 6, 5000).count, 0);
  const debt = terms({ capital: 120_000, rate: 12, quota: 40_000 });
  assert.deepEqual(debtFigures(debt, none, "2026-12"), {
    total: 122_456, remaining: 120_000, interest_total: 2456, interest_paid: 0,
    installments_left: 4, end_month: "2027-03", next_interest: 1200, payoff: 121_200,
  });
  // After this month's quota: 812.00 outstanding, three installments from January, no interest due to settle today.
  const paid = debtFigures(debt, { accrued: 40_000, settled: 40_000, principal: 38_800, interest: 1200, monthAccrued: 40_000 }, "2026-12")!;
  assert.deepEqual([paid.remaining, paid.installments_left, paid.end_month, paid.payoff, paid.interest_paid, paid.total],
    [81_200, 3, "2027-03", 81_200, 1200, 122_456]);
  const settled = debtFigures(debt, { accrued: 122_456, settled: 122_456, principal: 120_000, interest: 2456, monthAccrued: 0 }, "2027-04")!;
  assert.deepEqual([settled.remaining, settled.installments_left, settled.end_month, settled.payoff], [0, 0, null, 0]);
});

test("installments without a rate keep the fixed total", () => {
  const debt = terms({ capital: 100_000, interests: 20_000, quota: 10_000 });
  assert.deepEqual(debtFigures(debt, { ...none, accrued: 30_000, settled: 30_000 }, "2026-12"), {
    total: 120_000, remaining: 90_000, interest_total: 20_000, interest_paid: null,
    installments_left: 9, end_month: "2027-08", next_interest: null, payoff: 90_000,
  });
  // Everything registered, the last quota still pending: it ends this month.
  const pending = debtFigures(debt, { ...none, accrued: 120_000, settled: 110_000, monthAccrued: 10_000 }, "2026-12")!;
  assert.deepEqual([pending.remaining, pending.installments_left, pending.end_month, pending.payoff], [10_000, 1, "2026-12", 0]);
  assert.equal(debtFigures(terms({ quota: 78_000 }), none, "2026-12"), null);
});

test("a debt at maturity compounds yearly and has no early discount", () => {
  assert.equal(maturityTotal(600_000, 2, 36), 636_725);
  const debt = terms({ payment_type: "maturity", capital: 600_000, rate: 2, created_month: "2025-07", due_month: "2028-07" });
  assert.deepEqual(debtFigures(debt, none, "2026-12"), {
    total: 636_725, remaining: 636_725, interest_total: 36_725, interest_paid: null,
    installments_left: 1, end_month: "2028-07", next_interest: null, payoff: 636_725,
  });
  const advanced = debtFigures(debt, { ...none, accrued: 100_000, settled: 100_000 }, "2026-12")!;
  assert.deepEqual([advanced.remaining, advanced.installments_left, advanced.payoff], [536_725, 1, 536_725]);
  assert.equal(debtFigures(terms({ payment_type: "maturity", capital: 200_000, due_month: "2027-06" }), none, "2026-12")!.total, 200_000);
});
