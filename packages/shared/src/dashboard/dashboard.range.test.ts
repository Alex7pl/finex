import assert from "node:assert/strict";
import test from "node:test";
import { balanceChart } from "../charts.js";
import { dashboardFixture as data } from "./dashboard.fixtures.test-support.js";
import { dashboardPaths } from "./dashboard.paths.js";
import {
  datesPeriod, monthDays, monthRange, periodLabel, periodPresets, periodText, pickDay, rangeError, rangeInterval,
  rangeLabel, resolvePeriod,
} from "./dashboard.range.js";
import { cashFlowSummary, categoriesSummary, transactionsSummary } from "./dashboard.widgets.js";

const today = "2026-12-24";
const query = (path: string) => Object.fromEntries(new URL(path, "http://api").searchParams);

test("dates go from one day to a year and never past today", () => {
  assert.equal(rangeError({ from: today, to: today }, today), null);
  assert.equal(rangeError({ from: "2025-12-24", to: today }, today), null);
  for (const [from, to] of [
    ["", today], ["2026-02-30", today], ["2026-12-02", "2026-12-01"],
    [today, "2026-12-25"], ["2025-12-23", today], ["nope", "nope"],
  ] as const)
    assert.ok(rangeError({ from, to }, today), `${from} ${to}`);
  assert.deepEqual(monthRange("2026-12", today), { from: "2026-12-01", to: today });
  assert.deepEqual(monthRange("2026-11", today), { from: "2026-11-01", to: "2026-11-30" });
});

test("a shortcut is worked out from today and chosen dates stay as they are", () => {
  assert.ok(periodPresets.every(({ value }) => resolvePeriod(value, today)));
  assert.deepEqual(resolvePeriod("7d", today)?.custom, { from: "2026-12-18", to: today });
  assert.deepEqual(resolvePeriod("7d", "2027-01-03")?.custom, { from: "2026-12-28", to: "2027-01-03" });
  assert.deepEqual(resolvePeriod("year", today)?.custom, { from: "2026-01-01", to: today });
  assert.deepEqual(resolvePeriod("last-month", "2027-01-03"), { month: "2026-12", custom: null });
  const custom = { from: "2026-10-20", to: "2026-11-10" };
  assert.deepEqual(resolvePeriod(datesPeriod(custom), today), { month: "2026-11", custom });
  for (const wrong of ["", "8d", "2026-11-10_2026-10-20", "2026-12-01_2026-12-25", "2026-10-20_2026-11-10_x"])
    assert.equal(resolvePeriod(wrong, today), null, wrong);
  const filters = { month: "2026-12", range: "month", accountId: "" } as const;
  assert.equal(periodLabel({ ...filters, ...resolvePeriod("7d", today)!, period: "7d" }), "Últimos 7 días");
  assert.equal(periodLabel({ ...filters, custom, period: datesPeriod(custom) }), "20 oct – 10 nov 2026");
});

test("the calendar starts on Monday and two taps in any order make a range", () => {
  assert.deepEqual(monthDays("2026-12").slice(0, 2), [null, "2026-12-01"]);
  assert.equal(monthDays("2026-11").indexOf("2026-11-01"), 6);
  assert.equal(monthDays("2026-12").at(-1), "2026-12-31");
  const first = pickDay({ from: "2026-12-01", to: today }, "2026-12-10");
  assert.deepEqual(first, { from: "2026-12-10", to: null });
  assert.deepEqual(pickDay(first, "2026-12-15"), { from: "2026-12-10", to: "2026-12-15" });
  assert.deepEqual(pickDay(first, "2026-12-05"), { from: "2026-12-05", to: "2026-12-10" });
  assert.deepEqual(pickDay(first, "2026-12-10"), { from: "2026-12-10", to: "2026-12-10" });
});

test("chosen dates ask for whole days in Madrid, across the change of clocks", () => {
  const custom = { from: "2026-10-20", to: "2026-11-10" };
  const paths = dashboardPaths({ month: "2026-11", custom, range: "year", accountId: "" }, new Date("2026-12-24T10:00:00Z"));
  assert.equal(paths.balance, paths.monthly);
  assert.deepEqual(query(paths.monthly), {
    dateFrom: "2026-10-19T22:00:00.000Z", dateTo: "2026-11-10T23:00:00.000Z", interval: "day",
  });
  assert.equal(query(paths.months).dateFrom, "2026-05-31T22:00:00.000Z");
  assert.equal(query(paths.transactions).dateTo, "2026-11-10T22:59:59.999Z");
  assert.deepEqual(query(paths.budgets), { date: "2026-11-10" });
  assert.equal(paths.incomes, "/incomes?month=2026-11");
  assert.equal(rangeInterval({ from: "2026-09-01", to: "2026-12-01" }), "day");
  assert.equal(rangeInterval({ from: "2026-08-31", to: "2026-12-01" }), "month");
});

test("the widgets name the dates and compare with as many days before", () => {
  const custom = { from: "2026-10-05", to: "2026-10-14" };
  const chosen = { ...data, filters: { ...data.filters, custom }, monthly: { ...data.monthly, last_period_balance: "10.25" } };
  const flow = cashFlowSummary(chosen);
  assert.equal(flow.label, "Neto del 5 oct al 14 oct");
  assert.equal(flow.line, "40,00 € más que en los 10 días anteriores");
  assert.ok(flow.bars.every((bar) => !bar.current));
  assert.equal(categoriesSummary(chosen)?.label, "Gastado del 5 oct al 14 oct");
  assert.equal(transactionsSummary(chosen)?.label, "Del 5 oct al 14 oct");
  const day = { ...chosen, filters: { ...chosen.filters, custom: { from: "2026-10-05", to: "2026-10-05" } } };
  assert.equal(cashFlowSummary(day).label, "Neto del 5 oct");
  assert.equal(cashFlowSummary(day).line, "40,00 € más que el día anterior");
  assert.equal(periodText(day.filters), "el 5 oct");
  assert.equal(rangeLabel(custom), "5 oct – 14 oct 2026");
  assert.equal(rangeLabel({ from: "2025-12-30", to: "2026-01-02" }), "30 dic 2025 – 2 ene 2026");
});

test("the chart spreads the chosen days over its whole width, also a single one", () => {
  const point = (date: string) => ({ date, change: "0.00", acumulated_balance: "10.00" });
  const custom = { from: "2026-10-05", to: "2026-10-07" };
  const balance = { ...data.balance, history: ["2026-10-05", "2026-10-06", "2026-10-07"].map(point) };
  assert.deepEqual(balanceChart(balance, { ...data.filters, custom }).points.map(({ x }) => x), [0, 50, 100]);
  const one = balanceChart({ ...balance, history: [point("2026-10-05")] }, { ...data.filters, custom: { from: "2026-10-05", to: "2026-10-05" } });
  assert.deepEqual(one.points.map(({ x, label }) => [x, label]), [[0, "5 oct"]]);
});
