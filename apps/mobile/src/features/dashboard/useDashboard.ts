import { HistoryBalance } from "@finex/shared/accounts/accounts.schema.js";
import { BudgetList } from "@finex/shared/budgets/budgets.schema.js";
import { dashboardPaths } from "@finex/shared/dashboard/dashboard.paths.js";
import { resolvePeriod } from "@finex/shared/dashboard/dashboard.range.js";
import type { DashboardData, DashboardRange } from "@finex/shared/dashboard/dashboard.types.js";
import { dayEnd, madridDay, madridMonth } from "@finex/shared/dates.js";
import { TransactionList } from "@finex/shared/transactions/transactions.schema.js";
import * as SecureStore from "expo-secure-store";
import { useRef } from "react";
import { useAccounts, useSources, useUser } from "@/data/queries";
import { useApi } from "@/data/query";
import { createStore } from "@/store";

const KEY = "dashboard-period";
interface DashboardView {
  /** Without a month, the current one. */
  month: string | null;
  /** A shortcut or chosen dates, over the month. The only part remembered on this phone. */
  period: string | null;
  range: DashboardRange;
}
export const firstDashboardView: DashboardView = {
  month: null,
  period: null,
  range: "month",
};
/** What the summary is showing. */
export const dashboardView = createStore<DashboardView>({ ...firstDashboardView, period: savedPeriod() });

function savedPeriod() {
  try {
    return SecureStore.getItem(KEY) || null;
  } catch {
    return null;
  }
}
/** Going through the months forgets the chosen period: next time starts at the current month. */
export function showPeriod(change: { period: string } | { month: string | null }) {
  const view = { ...dashboardView.get(), month: null, period: null, ...change };
  dashboardView.set(view);
  SecureStore.setItem(KEY, view.period ?? "");
}

/** Everything the summary needs, once it is all there. While another month comes, the last one stays. */
export function useDashboard() {
  const view = dashboardView.use();
  const now = new Date();
  const resolved = view.period ? resolvePeriod(view.period, madridDay(now)) : null;
  const filters = {
    month: resolved?.month ?? view.month ?? madridMonth(now),
    period: resolved && view.period,
    custom: resolved?.custom,
    range: view.range,
    accountId: "",
  };
  // Up to the end of today, not to this instant: that would be another request on every render.
  const paths = dashboardPaths(filters, dayEnd(now));
  const user = useUser();
  const accounts = useAccounts();
  const monthly = useApi(paths.monthly, HistoryBalance);
  const balance = useApi(paths.balance, HistoryBalance);
  const months = useApi(paths.months, HistoryBalance);
  const transactions = useApi(paths.transactions, TransactionList);
  const budgets = useApi(paths.budgets, BudgetList);
  const incomes = useSources("income", filters.month);
  const debts = useSources("debt", filters.month);
  const queries = [user, accounts, monthly, balance, months, transactions, budgets, incomes, debts];

  const last = useRef<DashboardData>(null);
  let current: DashboardData | null = null;
  if (
    user.data && accounts.data && monthly.data && balance.data && months.data &&
    transactions.data && budgets.data && incomes.data && debts.data
  ) {
    current = {
      user: user.data,
      accounts: [...accounts.data],
      monthly: monthly.data,
      balance: balance.data,
      months: months.data,
      transactions: transactions.data,
      budgets: budgets.data.items.filter((budget) => budget.direction === "spending"),
      goals: budgets.data.items.filter((budget) => budget.direction === "saving"),
      incomes: incomes.data.items,
      debts: debts.data.items,
      filters,
      now: now.toISOString(),
    };
    last.current = current;
  }
  const failed = !current && queries.some((query) => query.isError);
  return { filters, data: failed ? null : last.current, loading: !current, queries };
}
