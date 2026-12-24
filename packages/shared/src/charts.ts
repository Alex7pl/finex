import type { HistoryBalance } from "./accounts/accounts.schema.js";
import { rangeInterval } from "./dashboard/dashboard.range.js";
import type { DashboardFilters } from "./dashboard/dashboard.types.js";
import { chartScale } from "./dashboard/dashboard.metrics.js";
import { daysInMonth } from "./dates.js";
import { cents } from "./money.js";
import type { PlanningDetail } from "./planning/planning.metrics.js";
import type { SourceCurve } from "./sources/sources.metrics.js";

/* The geometry of the charts, in a box of 100 by 100 with the origin at the top left. The web
   stretches an SVG over it and the app does the same: only the strokes and labels are theirs. */

/** Colours of the segments of a split, in order. */
const segmentColors = ["#24505a", "#b38a4e", "#a9502c", "#15313a", "#7a5a2a", "#8c8269"];
export const segmentColor = (index: number) => segmentColors[index % segmentColors.length]!;

const round = (value: number) => Math.round(value * 100) / 100;
const path = (points: readonly { x: number; y: number }[]) =>
  points.map((point, index) => `${index ? "L" : "M"}${point.x} ${point.y}`).join(" ");

/** What a budget has spent or a goal has saved, against its limit. */
export function planningChart(detail: PlanningDetail) {
  const top = Math.max(detail.limit, detail.current, detail.forecast?.total ?? 0, 1) * 1.14;
  const sx = (x: number) => round((x / detail.domain) * 100);
  const sy = (total: number) => round(100 - (Math.max(0, total) / top) * 100);
  const points = detail.points.map((point) => ({ ...point, x: sx(point.x), y: sy(point.total) }));
  const steps = points.map((point) =>
    detail.stepped ? ` H${point.x} V${point.y}` : ` L${point.x} ${point.y}`,
  );
  const line = `M0 100${steps.join("")} H${sx(detail.nowX)}`;
  return {
    points,
    line,
    area: `${line} V100 Z`,
    ideal: detail.ideal ? `M0 100 L100 ${sy(detail.limit)}` : null,
    forecast: detail.forecast
      ? path([
          { x: sx(detail.nowX), y: sy(detail.current) },
          { x: sx(detail.forecast.x), y: sy(detail.forecast.total) },
        ])
      : null,
    limitY: sy(detail.limit),
    nowX: sx(detail.nowX),
  };
}

/** What is left of a debt and its projection. */
export function debtChart(curve: SourceCurve) {
  const sx = (x: number) => round(((x - curve.x0) / (curve.x1 - curve.x0)) * 100);
  const place = (points: SourceCurve["solid"]) =>
    points.map((point) => ({ x: sx(point.x), y: round(100 - (point.y / curve.top) * 100) }));
  const solid = place(curve.solid);
  const line = path(solid);
  return {
    line,
    area: `${line} V100 H0 Z`,
    projection: curve.projection.length ? path(place(curve.projection)) : null,
    nowX: sx(curve.nowX),
    limitX: curve.limitX === null ? null : sx(curve.limitX),
    now: solid.at(-1)!,
    /** Height of the whole debt, where it starts from. */
    totalY: solid[0]!.y,
  };
}

const format = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("es-ES", { ...options, timeZone: "UTC" });
const dayLabel = format({ day: "numeric", month: "short" });
const monthLabel = format({ month: "short", year: "numeric" });

/** The money available along the chosen range. */
export function balanceChart(
  balance: HistoryBalance,
  { month, custom, range }: Pick<DashboardFilters, "month" | "custom" | "range">,
) {
  const wholeMonth = !custom && range === "month";
  const byMonth = custom ? rangeInterval(custom) === "month" : range === "year";
  const { history } = balance;
  const initial = Number(cents(balance.initial_balance));
  const values = history.map((point) => Number(cents(point.acumulated_balance)));
  // The month is drawn whole: the days to come stay blank.
  const domain = Math.max(1, wholeMonth ? daysInMonth(month) - 1 : history.length - 1);
  const scale = chartScale(Math.min(initial, ...values), Math.max(initial, ...values));
  const sy = (value: number) => round(100 - ((value - scale.low) / (scale.high - scale.low)) * 100);
  const points = history.map((point, index) => ({
    x: round(((wholeMonth ? Number(point.date.slice(8, 10)) - 1 : index) / domain) * 100),
    y: sy(values[index]!),
    value: values[index]!,
    label: (byMonth ? monthLabel : dayLabel).format(
      new Date(`${point.date.slice(0, 10)}T12:00:00Z`),
    ),
  }));
  const line = path(points);
  return {
    points,
    line,
    area: points.length ? `${line} V100 H${points[0]!.x} Z` : "",
    initialY: sy(initial),
    ticks: scale.ticks.map((value) => ({ value, y: sy(value) })),
    /** Width of one step, for the hit areas. */
    step: 100 / domain,
    /** First, middle and last point: the labels of the axis. */
    axis: [...new Set([points[0], points[Math.floor((points.length - 1) / 2)], points.at(-1)])].flatMap(
      (point) => (point ? [point] : []),
    ),
  };
}
