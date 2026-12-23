import type {
  DashboardWidgetId,
  DashboardWidgetSize,
} from "@finex/shared/dashboard/dashboard-layout.js";
import type { Icon } from "@phosphor-icons/react";
import {
  BankIcon,
  ChartLineUpIcon,
  ChartPieSliceIcon,
  HandCoinsIcon,
  ListChecksIcon,
  PiggyBankIcon,
  ReceiptIcon,
  TargetIcon,
  WalletIcon,
} from "@phosphor-icons/react";
import type { ComponentType } from "react";
import type { DashboardWidgetProps } from "../dashboard.types.js";
import { AccountsWidget } from "./AccountsWidget.js";
import { BalanceWidget } from "./BalanceWidget.js";
import { CashFlowWidget } from "./CashFlowWidget.js";
import { CategoriesWidget } from "./CategoriesWidget.js";
import { BudgetsWidget, GoalWidget } from "./PlanningWidgets.js";
import { DebtsWidget, IncomesWidget } from "./SourcesWidgets.js";
import { TransactionsWidget } from "./TransactionsWidget.js";

export interface DashboardWidgetDefinition {
  icon: Icon;
  component: ComponentType<DashboardWidgetProps>;
}

export const dashboardWidgetSizeClassNames: Record<
  DashboardWidgetSize,
  string
> = {
  standard: "xl:col-span-4",
  wide: "md:col-span-2 xl:col-span-8",
  full: "md:col-span-2 xl:col-span-12",
};

export const dashboardWidgetSizeLabels: Record<DashboardWidgetSize, string> = {
  standard: "normal",
  wide: "ancho",
  full: "completo",
};

export const dashboardWidgetRegistry: Record<
  DashboardWidgetId,
  DashboardWidgetDefinition
> = {
  balance: { icon: ChartLineUpIcon, component: BalanceWidget },
  "cash-flow": { icon: ListChecksIcon, component: CashFlowWidget },
  budgets: { icon: TargetIcon, component: BudgetsWidget },
  goal: { icon: PiggyBankIcon, component: GoalWidget },
  accounts: { icon: WalletIcon, component: AccountsWidget },
  incomes: { icon: HandCoinsIcon, component: IncomesWidget },
  debts: { icon: BankIcon, component: DebtsWidget },
  categories: { icon: ChartPieSliceIcon, component: CategoriesWidget },
  transactions: { icon: ReceiptIcon, component: TransactionsWidget },
};
