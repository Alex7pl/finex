import { accountsSplit } from "../accounts/accounts.metrics.js";
import { segmentColor } from "../charts.js";
import { madridDay } from "../dates.js";
import type { SourceKind } from "../ledger/ledger.schema.js";
import { cents, formatMoney } from "../money.js";
import { planningCopy, type PlanningDirection } from "../planning/planning.copy.js";
import { eur, euros, isFlagged, percent, planningCard, planningSummary } from "../planning/planning.metrics.js";
import { sourcesCopy } from "../sources/sources.copy.js";
import { matchesStatus, monthName, sourceCard, sourcesSummary } from "../sources/sources.metrics.js";
import type { DashboardWidgetId } from "./dashboard-layout.js";
import { categoryRanking, elapsedDays, owedTotal } from "./dashboard.metrics.js";
import { periodText, rangeDays } from "./dashboard.range.js";
import type { DashboardData } from "./dashboard.types.js";

/* Lo que dice cada widget del resumen. Todos tienen la misma forma: una etiqueta, una cifra, una
   frase, dos cifras de apoyo y sus piezas. `null` es que no hay nada que contar. */

export const widgetCopy: Record<
  DashboardWidgetId,
  { title: string; description: string; door?: string; empty: string }
> = {
  balance: {
    title: "Dinero disponible",
    description: "Cuánto tienes, cuánto debes y cómo ha cambiado el saldo.",
    empty: "Aún no hay saldo que dibujar en este periodo.",
  },
  "cash-flow": {
    title: "Balance del periodo",
    description: "Ingresos, gastos y neto de los últimos seis meses.",
    door: "Ver movimientos",
    empty: "Sin ingresos ni gastos completados en este periodo.",
  },
  budgets: {
    title: planningCopy.spending.shelf,
    description: "Cuánto te queda este mes y cuáles van en riesgo.",
    door: `Ver ${planningCopy.spending.many}`,
    empty: "No tienes presupuestos definidos.",
  },
  goal: {
    title: planningCopy.saving.shelf,
    description: "Lo que llevas ahorrado y lo que falta para cada meta.",
    door: `Ver ${planningCopy.saving.many}`,
    empty: "Aún no tienes objetivos de ahorro.",
  },
  accounts: {
    title: "Cuentas",
    description: "Cómo se reparte tu dinero entre tus cuentas.",
    door: "Ver cuentas",
    empty: "Todavía no tienes cuentas.",
  },
  incomes: {
    title: sourcesCopy.income.shelf,
    description: "Lo que entra cada mes y lo que falta por cobrar.",
    door: "Ver ingresos",
    empty: "Aún no tienes ingresos fijos.",
  },
  debts: {
    title: sourcesCopy.debt.shelf,
    description: "Lo que debes, tus cuotas y cuándo quedas libre.",
    door: "Ver deudas",
    empty: "Aún no tienes deudas apuntadas.",
  },
  categories: {
    title: "Gasto por categoría",
    description: "En qué se va el dinero del periodo.",
    door: "Ver gastos",
    empty: "Sin gastos completados en este periodo.",
  },
  transactions: {
    title: "Últimos movimientos",
    description: "Los cinco más recientes del periodo.",
    door: "Ver todos",
    empty: "No hay movimientos en este periodo.",
  },
};

export const balanceRanges = [
  { value: "week", label: "Semana" },
  { value: "month", label: "Mes" },
  { value: "year", label: "Año" },
] as const;

export function balanceSummary({
  balance,
  accounts,
  debts,
  filters,
}: Pick<DashboardData, "balance" | "accounts" | "debts" | "filters">) {
  const total = Number(cents(balance.total_balance));
  const change = total - Number(cents(balance.initial_balance));
  const account = accounts.find((item) => item.id === filters.accountId);
  const owed = owedTotal(debts);
  return {
    label: account ? `En ${account.name}` : "Entre todas tus cuentas",
    big: formatMoney(balance.total_balance),
    line: `${change > 0 ? "+" : ""}${eur(change)} desde el inicio del periodo`,
    // Las deudas no son de una cuenta: con una elegida, el patrimonio no se puede decir.
    stats: account
      ? undefined
      : [
          { label: "Debes", value: eur(owed) },
          { label: "Patrimonio neto", value: eur(total - owed) },
        ],
  };
}

const shortMonth = new Intl.DateTimeFormat("es-ES", { month: "short", timeZone: "UTC" });

export function cashFlowSummary({
  monthly,
  months,
  filters,
}: Pick<DashboardData, "monthly" | "months" | "filters">) {
  const income = Number(cents(monthly.income));
  const expenses = Number(cents(monthly.expenses));
  const net = income - expenses;
  // Cambio de saldo de cada mes: con todas las cuentas es ingresos menos gastos, porque las transferencias se anulan.
  const history = months.history.slice(-6).map((point) => ({
    month: point.date.slice(0, 7),
    amount: Number(cents(point.change)),
  }));
  const { custom } = filters;
  const days = custom ? rangeDays(custom) : 0;
  const last = history.at(-2);
  // Chosen dates compare with as many days right before them.
  const previous = custom
    ? {
        amount: Number(cents(monthly.last_period_balance)),
        when: days === 1 ? "el día anterior" : `en los ${days} días anteriores`,
      }
    : last && { amount: last.amount, when: `en ${monthName(last.month)}` };
  const tallest = Math.max(1, ...history.map((bar) => Math.abs(bar.amount)));
  const spent = income > 0 ? Math.round((expenses / income) * 1000) / 10 : null;
  return {
    label: custom ? `Neto ${periodText(filters).replace(/^el /, "del ")}` : `Neto de ${monthName(filters.month)}`,
    big: `${net > 0 ? "+" : ""}${eur(net)}`,
    line: previous
      ? `${eur(Math.abs(net - previous.amount))} ${net >= previous.amount ? "más" : "menos"} que ${previous.when}`
      : undefined,
    alert: net < 0,
    stats: [
      { label: "Ingresos", value: formatMoney(monthly.income) },
      { label: "Gastos", value: formatMoney(monthly.expenses) },
    ],
    /** Gastos frente a lo que queda de los ingresos; nada si no hubo ni unos ni otros. */
    split:
      income === 0 && expenses === 0
        ? null
        : {
            expenses,
            left: Math.max(0, net),
            text:
              spent === null
                ? "Gastos sin ingresos en este periodo"
                : `${spent.toLocaleString("es-ES")} % de los ingresos gastado`,
          },
    barsTitle: `Neto de los últimos ${history.length === 6 ? "seis" : history.length} meses`,
    bars: history.map((bar) => ({
      ...bar,
      label: shortMonth.format(new Date(`${bar.month}-15T12:00:00Z`)),
      text: euros(bar.amount),
      /** Altura de 0 a 1 sobre la mayor. */
      size: Math.abs(bar.amount) / tallest,
      current: !custom && bar.month === filters.month,
    })),
    note: "Solo movimientos completados. Transferencias excluidas.",
  };
}

/* En qué se va el dinero del mes: las categorías que más pesan, sobre los mismos gastos
   completados que suma el balance del mes. */
export function categoriesSummary({
  monthly,
  filters,
  now,
}: Pick<DashboardData, "monthly" | "filters" | "now">) {
  const ranking = categoryRanking(monthly.expenses_by_category);
  const top = ranking.rows[0];
  if (!top) return null;
  const days = filters.custom
    ? rangeDays(filters.custom)
    : elapsedDays(filters.month, madridDay(new Date(now)));
  return {
    label: `Gastado ${periodText(filters)}`,
    big: formatMoney(monthly.expenses),
    line: `El ${percent(top.share)} ${top.name ? `se va en ${top.name}` : "está sin categoría"}`,
    stats: [
      { label: "Media al día", value: eur(Number(cents(monthly.expenses)) / days) },
      { label: "Sin categoría", value: eur(ranking.uncategorized) },
    ],
    rows: ranking.rows.map((row, index) => ({
      id: row.category_id,
      name: row.name ? `${row.emoji ?? ""} ${row.name}`.trim() : "Sin categoría",
      color: row.color ?? segmentColor(index),
      amount: eur(row.cents),
      share: row.share,
      shareText: percent(row.share),
    })),
    rest: ranking.rest ? `y ${ranking.rest.count} más · ${eur(ranking.rest.cents)}` : null,
  };
}

/* Dónde está el dinero. El total ya lo dice el widget del dinero disponible: aquí va el reparto. */
export function accountsSummary({ accounts }: Pick<DashboardData, "accounts">) {
  if (!accounts.length) return null;
  const sorted = [...accounts].sort((a, b) => Number(cents(b.balance) - cents(a.balance)));
  const { total, positive, share } = accountsSplit(sorted);
  const first = positive[0];
  return {
    label: `${total} en ${accounts.length === 1 ? "1 cuenta" : `${accounts.length} cuentas`}`,
    line: first ? `El ${share(first)} % está en ${first.name}` : undefined,
    positive,
    rows: sorted.map((account) => ({ account, line: `${share(account)} % del total` })),
  };
}

/* Presupuestos y Objetivos son el mismo widget, como sus páginas. */
export function planningWidget(
  direction: PlanningDirection,
  { budgets, goals, now }: Pick<DashboardData, "budgets" | "goals" | "now">,
) {
  const copy = planningCopy[direction];
  const spending = direction === "spending";
  const items = spending ? budgets : goals;
  if (!items.length) return null;
  const summary = planningSummary(items);
  const flagged = items.filter(isFlagged).length;
  const today = madridDay(new Date(now));
  return {
    label: copy.total,
    big: summary.total,
    line: spending
      ? flagged
        ? `${flagged} de ${items.length} en riesgo`
        : "Todos bajo control"
      : `${flagged} de ${items.length} completados`,
    alert: spending && flagged > 0,
    stats: spending ? summary.stats.slice(0, 2) : [summary.stats[1]!, summary.stats[0]!],
    // Primero los que más han avanzado: el presupuesto más apurado, el objetivo más cerca.
    rows: [...items]
      .sort((a, b) => b.progress_percent - a.progress_percent)
      .map((budget) => {
        const card = planningCard(budget, today);
        return {
          id: budget.id,
          name: budget.name ?? copy.fallbackName,
          card,
          line: spending ? card.status : card.line,
        };
      }),
  };
}

/* Ingresos fijos y Deudas son el mismo widget, como sus páginas. */
export function sourcesWidget(
  kind: SourceKind,
  { incomes, debts, filters: { month } }: Pick<DashboardData, "incomes" | "debts" | "filters">,
) {
  const income = kind === "income";
  const items = income ? incomes : debts;
  if (!items.length) return null;
  const summary = sourcesSummary(kind, items, income ? debts : incomes, month);
  const stat = (label: string) => summary.stats.find((entry) => entry.label === label)!;
  const toCollect = income ? stat("Por cobrar este mes").value : "";
  const freeIn = income ? "" : stat("Libre de deudas en").value;
  // Los que cuentan este mes, y delante los que esperan su cobro o su cuota.
  const waiting: Partial<Record<string, number>> = { pend: 0, todo: 1 };
  return {
    label: sourcesCopy[kind].total,
    big: summary.total,
    line: income
      ? toCollect === eur(0)
        ? `Todo cobrado en ${monthName(month)}`
        : `${toCollect} por cobrar este mes`
      : freeIn === "—"
        ? "Sin fecha de fin"
        : `Libre de deudas en ${freeIn}`,
    stats: [summary.stats[0]!, stat(income ? "Tras tus cuotas" : "De tus ingresos fijos")],
    rows: items
      .filter(matchesStatus("a", month))
      .map((item) => ({ id: item.id, name: item.name, card: sourceCard(item, month) }))
      .sort((a, b) => (waiting[a.card.state] ?? 2) - (waiting[b.card.state] ?? 2)),
  };
}

const kinds = [
  ["income", "ingreso", "ingresos"],
  ["expense", "gasto", "gastos"],
  ["transfer", "transferencia", "transferencias"],
] as const;

export function transactionsSummary({
  transactions,
  filters,
}: Pick<DashboardData, "transactions" | "filters">) {
  if (!transactions.items.length) return null;
  const { counts } = transactions.summary;
  const when = periodText(filters);
  const rest = transactions.total - transactions.items.length;
  return {
    label: when[0]!.toUpperCase() + when.slice(1),
    big:
      transactions.total === 1
        ? "1 movimiento"
        : `${transactions.total.toLocaleString("es-ES")} movimientos`,
    line: kinds
      .filter(([kind]) => counts[kind])
      .map(([kind, one, many]) => `${counts[kind]} ${counts[kind] === 1 ? one : many}`)
      .join(" · "),
    rest: rest > 0 ? `y ${rest} más` : null,
  };
}
