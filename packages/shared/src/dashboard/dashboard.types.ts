import type { UserProfile } from "../users/users.schema.js";
import type {
  UpdatedAccount,
  HistoryBalance,
} from "../accounts/accounts.schema.js";
import type { BudgetDto } from "../budgets/budgets.schema.js";
import type { SourceDto } from "../ledger/ledger.schema.js";
import type { TransactionList } from "../transactions/transactions.schema.js";

export type DashboardRange = "week" | "month" | "year";
/** Days in Madrid, `YYYY-MM-DD`, both included. */
export interface DayRange {
  from: string;
  to: string;
}
export interface DashboardFilters {
  /** With chosen dates, the month of the last one: what fixed incomes and debts show. */
  month: string;
  /** What was chosen in the picker, as it is kept in the address and remembered (`resolvePeriod`). */
  period?: string | null;
  /** Chosen dates instead of a whole month; the chart covers them and `range` waits. */
  custom?: DayRange | null;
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
  /** With the figures of `filters.month`. Never scoped by account. */
  incomes: readonly SourceDto[];
  debts: readonly SourceDto[];
  /** The latest of the selected period, and the summary of all of them. */
  transactions: TransactionList;
  filters: DashboardFilters;
  now: string;
}
