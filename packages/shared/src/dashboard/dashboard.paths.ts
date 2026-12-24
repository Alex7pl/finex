import { dayStart, monthStart } from "../dates.js";
import { rangeInterval } from "./dashboard.range.js";
import type { DashboardFilters } from "./dashboard.types.js";

const DAY = 86_400_000;

/* What the summary asks the API for. `balance` is the chart; when it covers the same months
   as another request both paths are the same, so callers can ask once. */
export function dashboardPaths({ month, custom, range, accountId }: DashboardFilters, now: Date) {
  const start = custom ? dayStart(custom.from) : monthStart(month);
  // Chosen dates never go past today, and whole days compare with whole days before them.
  const end = custom
    ? dayStart(custom.to, 1)
    : new Date(Math.min(monthStart(month, 1).getTime(), now.getTime()));
  const scoped = (path: string, params: Record<string, string>) =>
    `${path}?${new URLSearchParams(accountId ? { ...params, accountId } : params)}`;
  const history = (from: Date, interval: "day" | "month") =>
    scoped("/accounts/balance-history", {
      dateFrom: from.toISOString(),
      dateTo: end.toISOString(),
      interval,
    });
  const monthly = history(start, custom ? rangeInterval(custom) : "day");
  const year = history(monthStart(month, -11), "month");
  return {
    monthly,
    balance:
      custom || range === "month" ? monthly : range === "year" ? year : history(new Date(end.getTime() - 7 * DAY), "day"),
    // The widgets read the last six months; the year chart already brings them.
    months: !custom && range === "year" ? year : history(monthStart(month, -5), "month"),
    transactions: scoped("/transactions", {
      dateFrom: start.toISOString(),
      dateTo: new Date(end.getTime() - 1).toISOString(),
      limit: "5",
      sortOrder: "desc",
    }),
    budgets: scoped("/budgets", custom ? { date: custom.to } : { month }),
    incomes: `/incomes?month=${month}`,
    debts: `/debts?month=${month}`,
  };
}
