import assert from "node:assert/strict";
import test from "node:test";
import { dashboardPaths } from "./dashboard.paths.js";

const now = new Date("2026-10-19T12:00:00.000Z");
const query = (path: string) => Object.fromEntries(new URL(path, "http://api").searchParams);

test("the current month ends now and its chart is asked once", () => {
  const paths = dashboardPaths({ month: "2026-10", range: "month", accountId: "" }, now);
  assert.equal(paths.balance, paths.monthly);
  assert.deepEqual(query(paths.monthly), {
    dateFrom: "2026-09-30T22:00:00.000Z",
    dateTo: "2026-10-19T12:00:00.000Z",
    interval: "day",
  });
  assert.equal(query(paths.months).dateFrom, "2026-04-30T22:00:00.000Z");
  assert.deepEqual(query(paths.transactions), {
    dateFrom: "2026-09-30T22:00:00.000Z",
    dateTo: "2026-10-19T11:59:59.999Z",
    limit: "5",
    sortOrder: "desc",
  });
});

test("the year chart already brings the last months, and the week goes back seven days from the end", () => {
  const year = dashboardPaths({ month: "2026-10", range: "year", accountId: "" }, now);
  assert.equal(year.balance, year.months);
  assert.equal(query(year.balance).dateFrom, "2025-10-31T23:00:00.000Z");
  const week = dashboardPaths({ month: "2026-09", range: "week", accountId: "" }, now);
  assert.equal(query(week.balance).dateFrom, "2026-09-23T22:00:00.000Z");
  assert.equal(query(week.balance).dateTo, "2026-09-30T22:00:00.000Z");
});

test("an account narrows the money, not the incomes and debts", () => {
  const paths = dashboardPaths({ month: "2026-10", range: "month", accountId: "one" }, now);
  for (const path of [paths.monthly, paths.months, paths.transactions, paths.budgets])
    assert.equal(query(path).accountId, "one");
  assert.equal(paths.incomes, "/incomes?month=2026-10");
  assert.equal(paths.debts, "/debts?month=2026-10");
});
