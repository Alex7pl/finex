import { HistoryBalance } from "@finex/shared/accounts/accounts.schema.js";
import { BudgetList } from "@finex/shared/budgets/budgets.schema.js";
import { dashboardPaths } from "@finex/shared/dashboard/dashboard.paths.js";
import type { DashboardData, DashboardRange } from "@finex/shared/dashboard/dashboard.types.js";
import { dayEnd, madridMonth } from "@finex/shared/dates.js";
import { TransactionList } from "@finex/shared/transactions/transactions.schema.js";
import { useRef } from "react";
import { useAccounts, useSources, useUser } from "@/data/queries";
import { useApi } from "@/data/query";
import { createStore } from "@/store";

/** Without a month, the current one. */
export const firstDashboardView: { month: string | null; range: DashboardRange } = { month: null, range: "month" };
/** What the summary is showing. */
export const dashboardView = createStore(firstDashboardView);

/** Everything the summary needs, once it is all there. While another month comes, the last one stays. */
export function useDashboard() {
  const view = dashboardView.use();
  const now = new Date();
  const filters = { month: view.month ?? madridMonth(now), range: view.range, accountId: "" };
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
  return { month: filters.month, data: failed ? null : last.current, loading: !current, queries };
}
