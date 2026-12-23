import { monthStart } from "../dates.js";
import type { DashboardFilters } from "./dashboard.types.js";

const DAY = 86_400_000;

/* What the summary asks the API for. `balance` is the chart; when it covers the same months
   as another request both paths are the same, so callers can ask once. */
export function dashboardPaths({ month, range, accountId }: DashboardFilters, now: Date) {
  const start = monthStart(month);
  const end = new Date(Math.min(monthStart(month, 1).getTime(), now.getTime()));
  const scoped = (path: string, params: Record<string, string>) =>
    `${path}?${new URLSearchParams(accountId ? { ...params, accountId } : params)}`;
  const history = (from: Date, interval: "day" | "month") =>
    scoped("/accounts/balance-history", {
      dateFrom: from.toISOString(),
      dateTo: end.toISOString(),
      interval,
    });
  const monthly = history(start, "day");
  const year = history(monthStart(month, -11), "month");
  return {
    monthly,
    balance:
      range === "month" ? monthly : range === "year" ? year : history(new Date(end.getTime() - 7 * DAY), "day"),
    // The widgets read the last six months; the year chart already brings them.
    months: range === "year" ? year : history(monthStart(month, -5), "month"),
    transactions: scoped("/transactions", {
      dateFrom: start.toISOString(),
      dateTo: new Date(end.getTime() - 1).toISOString(),
      limit: "5",
      sortOrder: "desc",
    }),
    budgets: scoped("/budgets", { month }),
    incomes: `/incomes?month=${month}`,
    debts: `/debts?month=${month}`,
  };
}
