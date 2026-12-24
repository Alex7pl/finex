import type { DashboardWidgetId } from "@finex/shared/dashboard/dashboard-layout.js";
import type { DashboardData } from "@finex/shared/dashboard/dashboard.types.js";
import {
  accountsSummary,
  cashFlowSummary,
  categoriesSummary,
  planningWidget,
  sourcesWidget,
  transactionsSummary,
  widgetCopy,
} from "@finex/shared/dashboard/dashboard.widgets.js";
import { accountsSplit } from "@finex/shared/accounts/accounts.metrics.js";
import { madridMonth } from "@finex/shared/dates.js";
import type { SourceKind } from "@finex/shared/ledger/ledger.schema.js";
import { cents, formatMoney } from "@finex/shared/money.js";
import type { MovementFilters } from "@finex/shared/movements/movements.filters.js";
import { groupByDay } from "@finex/shared/movements/movements.format.js";
import type { PlanningDirection } from "@finex/shared/planning/planning.copy.js";
import { monthlySum } from "@finex/shared/sources/sources.metrics.js";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { AccountMenu } from "@/features/accounts/AccountMenu";
import { openMovements } from "@/features/movements/filters";
import { MovementRow } from "@/features/movements/MovementRow";
import { openTab } from "@/features/navigation/openTab";
import { budgetOrb, sourceOrb, tint, type OrbLook } from "@/features/plan/look";
import { openPlan, openPlanItem } from "@/features/plan/plan";
import { Arch } from "@/ui/Arch";
import { Bars } from "@/ui/Bars";
import type { IconName } from "@/ui/Icon";
import { Row } from "@/ui/List";
import { Orb } from "@/ui/Orb";
import { openSheet } from "@/ui/sheets";
import { SplitBar } from "@/ui/SplitBar";
import { Tap } from "@/ui/Tap";
import { color, gutter } from "@/ui/theme";
import { Txt } from "@/ui/Txt";

/** What a widget says, whatever its size. */
export interface WidgetView {
  label?: string;
  big?: string;
  line?: string;
  alert?: boolean;
  stats?: readonly { label: string; value: string }[];
  /** Its picture and its figure when it takes half a row. */
  half: { orb?: OrbLook; segments?: readonly { share: number; color: string }[]; big?: string };
  /** What comes under the figures when it takes the whole row. */
  body: ReactNode;
}

interface Widget {
  icon: IconName;
  /** Goes to the screen it summarises. */
  open: (data: DashboardData) => void;
  /** `null` when there is nothing to tell. */
  view: (data: DashboardData) => WidgetView | null;
}

/** The Movements tab only knows "this month": any other period opens the whole list. */
const openMonth = ({ filters: { month, custom } }: DashboardData, filters: Partial<MovementFilters> = {}) =>
  openMovements({ period: !custom && month === madridMonth(new Date()) ? "month" : "all", ...filters });

const More = ({ children }: { children: string }) => (
  <Txt size={12} color={color.petrol} style={{ paddingTop: 12 }}>{children}</Txt>
);

/** The first rows of a list and how many more there are. */
function Rows<T>({ items, limit = 3, children }: { items: readonly T[]; limit?: number; children: (item: T) => ReactNode }) {
  return (
    <View style={{ paddingTop: 14 }}>
      {items.slice(0, limit).map(children)}
      {items.length > limit ? <More>{`y ${items.length - limit} más`}</More> : null}
    </View>
  );
}

const total = (amounts: readonly (string | null)[]) =>
  Number(amounts.reduce((sum, amount) => sum + (amount === null ? 0n : cents(amount)), 0n));
const level = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : 0);

/** Budgets and goals are the same widget, like their pages. */
function planning(direction: PlanningDirection, data: DashboardData): WidgetView | null {
  const summary = planningWidget(direction, data);
  if (!summary) return null;
  const spending = direction === "spending";
  const items = spending ? data.budgets : data.goals;
  const reached = level(total(items.map((item) => item.current)), total(items.map((item) => item.limit)));
  const { rows, ...figures } = summary;
  return {
    ...figures,
    half: { orb: { fill: spending ? 100 - reached : reached } },
    body: (
      <Rows items={rows}>
        {({ id, name, card, line }) => (
          <Row
            key={id}
            mark={<Orb size={40} {...budgetOrb(card)} />}
            title={name}
            line={line}
            lineColor={tint(card.alert)}
            value={card.big}
            valueColor={card.exceeded ? color.danger : color.ink}
            note={card.sub}
            onPress={() => openPlanItem(spending ? "budgets" : "goals", id)}
          />
        )}
      </Rows>
    ),
  };
}

/** Fixed incomes and debts are the same widget, like their pages. */
function sources(kind: SourceKind, data: DashboardData): WidgetView | null {
  const summary = sourcesWidget(kind, data);
  if (!summary) return null;
  const income = kind === "income";
  // Debts without an end have no total to compare with.
  const owed = data.debts.filter((debt) => debt.total_amount !== null);
  const orb: OrbLook = income
    ? { fill: level(total(data.incomes.map((item) => item.month_settled_amount)), monthlySum(data.incomes, data.filters.month)) }
    : { fill: level(total(owed.map((debt) => debt.remaining_amount)), total(owed.map((debt) => debt.total_amount))), tone: "tide" };
  const { rows, ...figures } = summary;
  return {
    ...figures,
    half: { orb },
    body: (
      <Rows items={rows}>
        {({ id, name, card }) => (
          <Row
            key={id}
            mark={<Orb size={40} {...sourceOrb(card)} />}
            title={name}
            line={card.line}
            lineColor={tint(card.alert)}
            value={card.big}
            note={card.fixed ? card.status : card.sub}
            onPress={() => openPlanItem(income ? "incomes" : "debts", id)}
          />
        )}
      </Rows>
    ),
  };
}

function cashFlow(data: DashboardData): WidgetView {
  const { split, bars, barsTitle, note, ...figures } = cashFlowSummary(data);
  const segments = split
    ? [{ share: split.expenses, color: color.terracotta }, { share: split.left, color: color.petrol }]
    : undefined;
  return {
    ...figures,
    half: { segments },
    body: (
      <>
        {split && segments ? (
          <View style={{ paddingTop: 14, gap: 6 }}>
            <SplitBar segments={segments} />
            <Txt size={12} color={color.inkMuted}>{split.text}</Txt>
          </View>
        ) : (
          <Txt size={14} color={color.inkMuted} style={{ paddingTop: 14 }}>{widgetCopy["cash-flow"].empty}</Txt>
        )}
        {bars.length > 1 ? (
          <>
            <Txt size={12} color={color.inkMuted} style={{ paddingTop: 18, paddingBottom: 6 }}>{barsTitle}</Txt>
            <Bars
              label={bars.map((bar) => `${bar.label} ${bar.text}`).join(", ")}
              height={72}
              items={bars.map((bar) => ({
                ...bar,
                color: bar.amount < 0 ? color.terracotta : bar.current ? color.goldDeep : color.stoneStrong,
              }))}
            />
          </>
        ) : null}
        <Txt size={12} color={color.inkMuted} style={{ paddingTop: 12 }}>{note}</Txt>
      </>
    ),
  };
}

function accounts(data: DashboardData): WidgetView | null {
  const summary = accountsSummary(data);
  if (!summary) return null;
  const segments = summary.positive.map((account) => ({
    share: Number(cents(account.balance)),
    color: account.color ?? color.stoneStrong,
  }));
  return {
    label: summary.label,
    line: summary.line,
    half: { segments, big: accountsSplit(data.accounts).total },
    body: (
      <>
        {segments.length ? <View style={{ paddingTop: 12 }}><SplitBar segments={segments} /></View> : null}
        <Rows items={summary.rows} limit={4}>
          {({ account, line }) => (
            <Row
              key={account.id}
              mark={<Arch color={account.color} width={24} height={32} />}
              title={account.name}
              line={line}
              value={formatMoney(account.balance)}
              valueColor={cents(account.balance) < 0n ? color.danger : color.ink}
              onPress={() => openSheet(<AccountMenu account={account} canMove={data.accounts.length > 1} />)}
            />
          )}
        </Rows>
      </>
    ),
  };
}

function categories(data: DashboardData): WidgetView | null {
  const summary = categoriesSummary(data);
  if (!summary) return null;
  const { rows, rest, ...figures } = summary;
  return {
    ...figures,
    half: { segments: rows },
    body: (
      <View style={{ paddingTop: 10 }}>
        {rows.map((row) => (
          <Tap key={row.id ?? "none"} onPress={() => openMonth(data, { kind: "expense", category: row.id })} style={styles.category}>
            <View style={styles.categoryLine}>
              <Txt size={14} numberOfLines={1} style={{ flex: 1 }}>{row.name}</Txt>
              <Txt size={12} color={color.inkMuted}>{row.shareText}</Txt>
              <Txt size={14} style={{ minWidth: 84, textAlign: "right" }}>{row.amount}</Txt>
            </View>
            <View style={{ height: 6, backgroundColor: color.stoneLine }}>
              <View style={{ height: 6, width: `${row.share}%`, backgroundColor: row.color }} />
            </View>
          </Tap>
        ))}
        {rest ? <More>{rest}</More> : null}
      </View>
    ),
  };
}

function transactions(data: DashboardData): WidgetView | null {
  const summary = transactionsSummary(data);
  if (!summary) return null;
  const { rest, ...figures } = summary;
  return {
    ...figures,
    half: {},
    body: (
      <>
        <View style={styles.movements}>
          {groupByDay(data.transactions.items).map((day) => (
            <View key={day.key}>
              <Txt size={12} font="semibold" color={color.inkMuted} style={styles.day}>{day.label}</Txt>
              {day.items.map((movement) => <MovementRow key={movement.id} movement={movement} background={color.surface} />)}
            </View>
          ))}
        </View>
        {rest ? <More>{rest}</More> : null}
      </>
    ),
  };
}

/** The night block of the balance has a shape of its own. */
export const widgets: Record<Exclude<DashboardWidgetId, "balance">, Widget> = {
  "cash-flow": { icon: "ListChecks", open: openMonth, view: cashFlow },
  budgets: { icon: "Target", open: () => openPlan("budgets"), view: (data) => planning("spending", data) },
  goal: { icon: "PiggyBank", open: () => openPlan("goals"), view: (data) => planning("saving", data) },
  accounts: { icon: "Wallet", open: () => openTab("/accounts"), view: accounts },
  incomes: { icon: "HandCoins", open: () => openPlan("incomes"), view: (data) => sources("income", data) },
  debts: { icon: "Bank", open: () => openPlan("debts"), view: (data) => sources("debt", data) },
  categories: { icon: "ChartPieSlice", open: (data) => openMonth(data, { kind: "expense" }), view: categories },
  transactions: { icon: "Receipt", open: openMonth, view: transactions },
};

const styles = StyleSheet.create({
  category: { minHeight: 52, paddingVertical: 8, justifyContent: "center", gap: 6 },
  categoryLine: { flexDirection: "row", alignItems: "baseline", gap: 10 },
  // Its rows bring their own margins and the thread that joins them.
  movements: { marginHorizontal: -gutter, paddingTop: 10 },
  day: { paddingHorizontal: gutter, paddingVertical: 9 },
});
