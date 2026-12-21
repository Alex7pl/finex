import assert from "node:assert/strict";
import test from "node:test";
import { debts, incomes, month } from "../sources/sources.fixtures.test-support.js";
import { sourcesSummary } from "../sources/sources.metrics.js";
import { eur } from "../planning/planning.metrics.js";
import {
  categoryRanking,
  chartScale,
  compactEuro,
  elapsedDays,
  owedTotal,
} from "./dashboard.metrics.js";
import { daysInMonth, shiftMonth } from "./dashboard-period.js";

test("chartScale covers the values with round ticks, also for a flat line", () => {
  assert.deepEqual(chartScale(1359082, 1482582), {
    low: 1350000,
    high: 1500000,
    ticks: [1350000, 1400000, 1450000, 1500000],
  });
  const flat = chartScale(15025, 15025);
  assert.ok(flat.low < 15025 && flat.high > 15025 && flat.ticks.length >= 2);
  const zero = chartScale(0, 0);
  assert.ok(zero.low < 0 && zero.high > 0);
  assert.equal(compactEuro(1450000), "14,5 mil €");
  assert.equal(compactEuro(85000), "850 €");
});

test("categoryRanking keeps the largest four with their share and adds up the rest", () => {
  const entry = (name: string | null, amount: string) => ({
    category_id: name && `id-${name}`, name, color: null, emoji: null, amount, count: 1,
  });
  const ranking = categoryRanking([
    entry("Vivienda", "780.00"), entry("Préstamos", "285.00"), entry("Supermercado", "214.30"),
    entry("Ocio", "131.20"), entry("Restaurantes", "112.60"), entry(null, "47.80"), entry("Transporte", "41.50"),
  ]);
  assert.deepEqual(ranking.rows.map((row) => row.share), [48.4, 17.7, 13.3, 8.1]);
  assert.deepEqual(ranking.rest, { count: 3, cents: 20190 });
  assert.equal(ranking.uncategorized, 4780);
  assert.deepEqual(categoryRanking([]), { rows: [], rest: null, uncategorized: 0 });
});

test("owedTotal is the total of the Debts page", () => {
  assert.equal(eur(owedTotal(debts)), sourcesSummary("debt", debts, incomes, month).total);
  assert.equal(owedTotal([]), 0);
});

test("months shift across years and count their days", () => {
  assert.equal(shiftMonth("2026-01", -1), "2025-12");
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
  assert.equal(shiftMonth("2026-12", -5), "2026-07");
  assert.equal(daysInMonth("2028-02"), 29);
  assert.equal(elapsedDays("2026-12", "2026-12-21"), 21);
  assert.equal(elapsedDays("2026-11", "2026-12-21"), 30);
});
