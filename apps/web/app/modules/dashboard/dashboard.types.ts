import type { UserProfile } from "@finex/shared/users/users.schema.js";
import type {
  UpdatedAccount,
  HistoryBalance,
} from "@finex/shared/accounts/accounts.schema.js";
import type { BudgetDto } from "@finex/shared/budgets/budgets.schema.js";
import type { SourceDto } from "@finex/shared/ledger/ledger.schema.js";
import type { TransactionList } from "@finex/shared/transactions/transactions.schema.js";

export type DashboardRange = "week" | "month" | "year";
export interface DashboardFilters {
  month: string;
  range: DashboardRange;
  accountId: string;
}
export interface DashboardData {
  user: UserProfile;
  accounts: UpdatedAccount[];
  balance: HistoryBalance;
  monthly: HistoryBalance;
  /** One point per month, ending in the selected one; the widgets read the last six. */
  months: HistoryBalance;
  budgets: readonly BudgetDto[];
  /** Budgets with direction `saving`. */
  goals: readonly BudgetDto[];
  /** With the figures of the selected month. Never scoped by account. */
  incomes: readonly SourceDto[];
  debts: readonly SourceDto[];
  /** The latest of the selected month, and the summary of all of them. */
  transactions: TransactionList;
  filters: DashboardFilters;
  now: string;
}
export interface DashboardWidgetProps {
  dashboard: DashboardData;
}
export type ProfileActionData = { ok: true } | { ok: false; message: string };
