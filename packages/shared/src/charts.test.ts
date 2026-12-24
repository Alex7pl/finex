import assert from "node:assert/strict";
import test from "node:test";
import { balanceChart, debtChart, planningChart } from "./charts.js";
import { dashboardFixture } from "./dashboard/dashboard.fixtures.test-support.js";
import { sourceDetail } from "./sources/sources.metrics.js";
import { month, mortgage } from "./sources/sources.fixtures.test-support.js";
import type { PlanningDetail } from "./planning/planning.metrics.js";

const inBox = (value: number) => value >= 0 && value <= 100;

test("a budget steps day by day and draws its limit, pace and forecast", () => {
  const detail = {
    points: [{ x: 5, total: 2000, label: "", text: "" }, { x: 10, total: 5000, label: "", text: "" }],
    stepped: true, domain: 20, nowX: 10, current: 5000, limit: 10000,
    forecast: { x: 20, total: 10000 }, ideal: true,
  } as unknown as PlanningDetail;
  const chart = planningChart(detail);
  assert.equal(chart.line, "M0 100 H25 V82.46 H50 V56.14 H50");
  assert.equal(chart.area, `${chart.line} V100 Z`);
  assert.equal(chart.forecast, "M50 56.14 L100 12.28");
  assert.equal(chart.ideal, "M0 100 L100 12.28");
  assert.equal(chart.limitY, 12.28);
  assert.match(planningChart({ ...detail, stepped: false }).line, /^M0 100 L25 82\.46 L50 56\.14 H50$/);
});

test("the curve of a debt goes from its start to its projected end", () => {
  const { curve } = sourceDetail(mortgage, { id: mortgage.id, points: [] }, month, 0);
  const chart = debtChart(curve!);
  assert.ok(chart.line.startsWith("M0 "));
  assert.ok(chart.projection);
  assert.ok(inBox(chart.nowX) && inBox(chart.limitX!) && inBox(chart.now.y));
});

test("the month of the balance is drawn whole and an empty one draws nothing", () => {
  const chart = balanceChart(dashboardFixture.balance, { range: "month", month: "2026-10" });
  assert.equal(chart.points[0]?.x, 60);
  assert.equal(chart.points[0]?.label, "19 oct");
  assert.equal(chart.axis.length, 1);
  assert.ok(chart.ticks.every((tick) => inBox(tick.y)));
  const empty = balanceChart({ ...dashboardFixture.balance, history: [] }, { range: "month", month: "2026-10" });
  assert.deepEqual([empty.points, empty.axis, empty.area], [[], [], ""]);
});
