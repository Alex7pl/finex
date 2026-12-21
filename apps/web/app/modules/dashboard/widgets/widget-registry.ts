import type { DashboardWidgetProps } from "../dashboard.types.js";
import type { ComponentType } from "react";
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
import type {
  DashboardWidgetId,
  DashboardWidgetSize,
} from "../dashboard-layout.js";
import { AccountsWidget } from "./AccountsWidget.js";
import { BalanceWidget } from "./BalanceWidget.js";
import { CashFlowWidget } from "./CashFlowWidget.js";
import { CategoriesWidget } from "./CategoriesWidget.js";
import { BudgetsWidget, GoalWidget } from "./PlanningWidgets.js";
import { DebtsWidget, IncomesWidget } from "./SourcesWidgets.js";
import { TransactionsWidget } from "./TransactionsWidget.js";

export interface DashboardWidgetDefinition {
  id: DashboardWidgetId;
  title: string;
  description: string;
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
  balance: {
    id: "balance",
    title: "Dinero disponible",
    description: "Cuánto tienes, cuánto debes y cómo ha cambiado el saldo.",
    icon: ChartLineUpIcon,
    component: BalanceWidget,
  },
  "cash-flow": {
    id: "cash-flow",
    title: "Balance del mes",
    description: "Ingresos, gastos y neto de los últimos seis meses.",
    icon: ListChecksIcon,
    component: CashFlowWidget,
  },
  budgets: {
    id: "budgets",
    title: "Presupuestos",
    description: "Cuánto te queda este mes y cuáles van en riesgo.",
    icon: TargetIcon,
    component: BudgetsWidget,
  },
  goal: {
    id: "goal",
    title: "Objetivos",
    description: "Lo que llevas ahorrado y lo que falta para cada meta.",
    icon: PiggyBankIcon,
    component: GoalWidget,
  },
  accounts: {
    id: "accounts",
    title: "Cuentas",
    description: "Cómo se reparte tu dinero entre tus cuentas.",
    icon: WalletIcon,
    component: AccountsWidget,
  },
  incomes: {
    id: "incomes",
    title: "Ingresos fijos",
    description: "Lo que entra cada mes y lo que falta por cobrar.",
    icon: HandCoinsIcon,
    component: IncomesWidget,
  },
  debts: {
    id: "debts",
    title: "Deudas",
    description: "Lo que debes, tus cuotas y cuándo quedas libre.",
    icon: BankIcon,
    component: DebtsWidget,
  },
  categories: {
    id: "categories",
    title: "Gasto por categoría",
    description: "En qué se va el dinero del mes.",
    icon: ChartPieSliceIcon,
    component: CategoriesWidget,
  },
  transactions: {
    id: "transactions",
    title: "Últimos movimientos",
    description: "Los cinco más recientes del mes.",
    icon: ReceiptIcon,
    component: TransactionsWidget,
  },
};
