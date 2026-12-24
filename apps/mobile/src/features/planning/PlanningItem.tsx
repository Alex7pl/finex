import { BudgetHistory, type BudgetDto } from "@finex/shared/budgets/budgets.schema.js";
import { planningChart } from "@finex/shared/charts.js";
import { madridDay } from "@finex/shared/dates.js";
import { periodLabel, planningCopy } from "@finex/shared/planning/planning.copy.js";
import { eur, euros, periodProgress, planningDetail, type PlanningDetail } from "@finex/shared/planning/planning.metrics.js";
import { TransactionList } from "@finex/shared/transactions/transactions.schema.js";
import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { useAccounts, useBudgets } from "@/data/queries";
import { useApi } from "@/data/query";
import { missingAccount } from "@/features/accounts/missingAccount";
import { LastMovements } from "@/features/movements/LastMovements";
import { NewMovementSheet } from "@/features/movements/MovementSheet";
import { Hero } from "@/features/plan/Hero";
import { budgetLook } from "@/features/plan/look";
import { useItem } from "@/features/plan/plan";
import { Bars } from "@/ui/Bars";
import { Button } from "@/ui/Button";
import { Stats } from "@/ui/Figures";
import { LineChart } from "@/ui/LineChart";
import { SectionTitle } from "@/ui/List";
import { Loading } from "@/ui/Loading";
import { Screen, ScreenTitle } from "@/ui/Screen";
import { openSheet } from "@/ui/sheets";
import { color, gutter } from "@/ui/theme";
import { Txt } from "@/ui/Txt";
import { DeletePlanningSheet } from "./DeletePlanningSheet";
import { PlanningSheet } from "./PlanningSheet";
import { ResetPlanningSheet } from "./ResetPlanningSheet";

/** The page of a budget or a goal. */
export function PlanningItem({ id }: { id: string }) {
  const accounts = useAccounts();
  const budgets = useBudgets();
  const history = useApi(`/budgets/${id}/history`, BudgetHistory);
  const movements = useApi(`/transactions?budgetId=${id}&limit=5`, TransactionList);
  const budget = useItem(budgets.data?.items, id);
  if (!budget || !history.data) {
    return (
      <Screen title="" back={{ label: "Plan", onPress: router.back }} background={color.parchment}>
        <Loading of={[budgets, history]} />
      </Screen>
    );
  }

  const today = madridDay(new Date());
  const copy = planningCopy[budget.direction];
  const saving = budget.direction === "saving";
  const look = budgetLook(budget, today);
  const detail = planningDetail(budget, history.data, today);
  const progress = periodProgress(budget, today);
  const when = progress
    ? ` · ${periodLabel(budget.period)} · día ${progress.day} de ${progress.days}`
    : detail.since
      ? ` · desde ${detail.since}`
      : "";
  const act = () => {
    if (!missingAccount(accounts.data)) openSheet(<NewMovementSheet type={saving ? "income" : "expense"} budget={id} />);
  };
  return (
    <Screen
      title={look.name}
      back={{ label: copy.shelf, onPress: router.back }}
      background={color.parchment}
      footer={
        <>
          <Button grow label={copy.act} onPress={act} />
          <Button
            kind="secondary"
            icon="PencilSimple"
            accessibilityLabel={`Editar ${look.name}`}
            onPress={() => openSheet(<PlanningSheet direction={budget.direction} budget={budget} />)}
          />
          {!saving && budget.period ? (
            <Button
              kind="secondary"
              icon="ArrowCounterClockwise"
              accessibilityLabel={`Reiniciar ${look.name}`}
              onPress={() => openSheet(<ResetPlanningSheet budget={budget} />)}
            />
          ) : null}
          <Button
            kind="secondary"
            icon="Trash"
            accessibilityLabel={`Eliminar ${look.name}`}
            onPress={() => openSheet(<DeletePlanningSheet budget={budget} />)}
          />
        </>
      }
    >
      <ScreenTitle sub={look.status + when}>{look.name}</ScreenTitle>
      <Hero look={look} note={look.orb.pace == null ? null : "La línea punteada marca dónde deberías ir hoy."} />
      <View style={{ paddingHorizontal: gutter }}>
        {detail.milestones ? (
          <>
            <SectionTitle>Hitos</SectionTitle>
            <Milestones items={detail.milestones} />
          </>
        ) : null}
        <SectionTitle>{copy.chart}</SectionTitle>
        <Evolution detail={detail} direction={budget.direction} />
        {detail.stats.length ? <Stats items={detail.stats} style={{ marginTop: 24 }} /> : null}
        <SectionTitle>{copy.bars}</SectionTitle>
        <Bars
          label={detail.bars.map((bar) => `${bar.label} ${euros(bar.amount)}`).join(", ")}
          height={100}
          expected={detail.barsAgainstLimit ? detail.limit : undefined}
          items={detail.bars.map((bar) => ({
            label: bar.label,
            amount: bar.amount,
            text: euros(bar.amount).replace(" €", ""),
            color:
              detail.barsAgainstLimit && bar.amount > detail.limit
                ? color.terracotta
                : bar.current
                  ? color.goldDeep
                  : detail.barsAgainstLimit
                    ? color.petrol
                    : color.stoneStrong,
          }))}
        />
        {detail.barsNote ? <Txt size={12} color={color.inkMuted} style={{ marginTop: 10 }}>{detail.barsNote}</Txt> : null}
      </View>
      <LastMovements title={copy.movements} movements={movements} filters={{ budget: id }} />
    </Screen>
  );
}

function Evolution({ detail, direction }: { detail: PlanningDetail; direction: BudgetDto["direction"] }) {
  const copy = planningCopy[direction];
  const chart = planningChart(detail);
  const saving = direction === "saving";
  const stroke = saving ? color.goldDeep : color.petrol;
  const limit = saving ? color.goldInk : color.terracotta;
  return (
    <LineChart
      label={copy.chart}
      points={chart.points}
      node={stroke}
      area={{ d: chart.area, color: saving ? color.gold : color.petrol, opacity: 0.26 }}
      lines={[
        { d: chart.line, color: stroke, width: 2, name: copy.series },
        { d: chart.forecast, color: stroke, width: 1.5, dash: "5 4", name: "Previsión" },
        { d: `M0 ${chart.limitY}H100`, color: limit, dash: "4 3", name: copy.limit },
        { d: chart.ideal, color: color.inkMuted, dash: "1 4", name: "Ritmo ideal" },
        { d: `M${chart.nowX} 0V100`, color: color.inkMuted, dash: "1 3" },
      ]}
      limit={{ y: chart.limitY, label: `${copy.limit} ${eur(detail.limit)}`, color: limit }}
      ticks={detail.ticks}
      empty="Aún no hay movimientos. La curva empezará con el primero."
    />
  );
}

/** Four arches that turn gold as the goal goes past them. */
const Milestones = ({ items }: { items: NonNullable<PlanningDetail["milestones"]> }) => (
  <View style={styles.milestones}>
    {items.map((item) => {
      const ink = item.when ? color.ink : color.inkMuted;
      return (
        <View key={item.label} accessible style={[styles.milestone, { borderColor: item.when ? color.goldDeep : color.cardLine }]}>
          <Txt font="serif" size={22} color={ink}>{item.label}</Txt>
          <Txt size={11} color={ink} maxFontSizeMultiplier={1.1} style={{ marginTop: 4, textAlign: "center" }}>{item.when ?? "pendiente"}</Txt>
        </View>
      );
    })}
  </View>
);

const styles = StyleSheet.create({
  milestones: { flexDirection: "row", gap: 8 },
  milestone: {
    flex: 1,
    paddingTop: 16,
    paddingBottom: 12,
    paddingHorizontal: 4,
    alignItems: "center",
    borderWidth: 1,
    borderTopLeftRadius: 999,
    borderTopRightRadius: 999,
  },
});
