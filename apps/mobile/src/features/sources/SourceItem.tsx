import { debtChart } from "@finex/shared/charts.js";
import { madridMonth, shortDate } from "@finex/shared/dates.js";
import { SourceHistory, type SourceKind } from "@finex/shared/ledger/ledger.schema.js";
import { movementsCommands } from "@finex/shared/movements/movements.commands.js";
import { eur, euros } from "@finex/shared/planning/planning.metrics.js";
import { sourcesCommands } from "@finex/shared/sources/sources.commands.js";
import { sourcesCopy } from "@finex/shared/sources/sources.copy.js";
import {
  monthlySum,
  pendingLine,
  sourceCard,
  sourceDetail,
  sourceFacts,
  type PendingLine,
  type SourceCurve,
  type SourceDetail,
} from "@finex/shared/sources/sources.metrics.js";
import { TransactionList } from "@finex/shared/transactions/transactions.schema.js";
import { router } from "expo-router";
import { View } from "react-native";
import { useAccounts, useBudgets, useCategories, useSources } from "@/data/queries";
import { useAction, useApi } from "@/data/query";
import { LastMovements } from "@/features/movements/LastMovements";
import { Hero } from "@/features/plan/Hero";
import { sourceLook } from "@/features/plan/look";
import { useItem } from "@/features/plan/plan";
import { Bars } from "@/ui/Bars";
import { Button } from "@/ui/Button";
import { Facts, Stats } from "@/ui/Figures";
import { LineChart } from "@/ui/LineChart";
import { SectionTitle } from "@/ui/List";
import { Loading } from "@/ui/Loading";
import { Screen, ScreenTitle } from "@/ui/Screen";
import { openSheet } from "@/ui/sheets";
import { SplitBar, SplitLegend } from "@/ui/SplitBar";
import { color, gutter } from "@/ui/theme";
import { Txt } from "@/ui/Txt";
import { DeleteSourceSheet } from "./DeleteSourceSheet";
import { IncomePlanner } from "./IncomePlanner";
import { PaySheet } from "./PaySheet";
import { SourceSheet } from "./SourceSheet";

const barColor = {
  current: color.goldDeep,
  above: color.petrol,
  below: color.terracotta,
  even: color.stoneStrong,
  pending: color.danger,
  none: "transparent",
};

/** The page of a fixed income or a debt. */
export function SourceItem({ kind, id }: { kind: SourceKind; id: string }) {
  const copy = sourcesCopy[kind];
  const month = madridMonth(new Date());
  const sources = useSources(kind, month);
  const incomes = useSources("income", month);
  const history = useApi(`${copy.path}/${id}/history`, SourceHistory);
  const movements = useApi(`/transactions?${kind}Id=${id}&limit=6`, TransactionList);
  const { data: accounts = [] } = useAccounts();
  const { data: categories = [] } = useCategories();
  const budgets = useBudgets();
  const toggle = useAction(sourcesCommands(kind)["toggle-source"]);
  const settle = useAction(movementsCommands.settle);
  const item = useItem(sources.data?.items, id);
  const back = { label: copy.shelf, onPress: router.back };
  if (!item || !incomes.data || !history.data) {
    return <Screen title="" back={back} background={color.parchment}><Loading of={[sources, incomes, history]} /></Screen>;
  }

  const card = sourceCard(item, month);
  const look = sourceLook(item, month);
  const detail = sourceDetail(item, history.data, month, monthlySum(incomes.data.items, month));
  const account = accounts.find((one) => one.id === item.account_id)?.name ?? "Cuenta";
  const category = categories.find((one) => one.id === item.category_id)?.name ?? "Sin categoría";
  const latest = movements.data?.items ?? [];
  const waiting = latest.map(pendingLine).find((line) => line !== null);
  const canPay = item.is_active && !card.done;
  const settleLine = ({ movement_id, line_id }: PendingLine) => settle.run({ movement_id, line_id });
  const flip = () => toggle.run({ source_id: id, active: String(!item.is_active) });
  return (
    <Screen
      title={item.name}
      back={back}
      background={color.parchment}
      footer={
        <>
          {!canPay ? null : waiting ? (
            <Button grow label={copy.settle} busy={settle.pending} onPress={() => settleLine(waiting)} />
          ) : (
            <Button grow label={card.atMaturity ? "Pagar" : copy.accrue} onPress={() => openSheet(<PaySheet item={item} />)} />
          )}
          {card.done ? null : item.is_active ? (
            <Button kind="secondary" icon="Pause" accessibilityLabel={`Pausar ${item.name}`} busy={toggle.pending} onPress={flip} />
          ) : (
            <Button grow icon="Play" label="Reanudar" busy={toggle.pending} onPress={flip} />
          )}
          <Button
            kind="secondary"
            icon="PencilSimple"
            accessibilityLabel={`Editar ${item.name}`}
            onPress={() => openSheet(<SourceSheet kind={kind} item={item} />)}
          />
          <Button
            kind="secondary"
            icon="Trash"
            accessibilityLabel={`Eliminar ${item.name}`}
            onPress={() => openSheet(<DeleteSourceSheet item={item} canPause={canPay} />)}
          />
        </>
      }
    >
      <ScreenTitle sub={`${card.status} · ${account} · ${category}`}>{item.name}</ScreenTitle>
      <Hero look={look} note={card.orbNote} />
      <View style={{ paddingHorizontal: gutter }}>
        {/* If the account it arrives at changes, the plan that counts is the one the API has saved. */}
        {kind === "income" && accounts.length && budgets.data ? (
          <IncomePlanner key={item.account_id} item={item} accounts={accounts} budgets={budgets.data.items} month={month} />
        ) : null}
        <SectionTitle>{detail.curve ? "Lo que queda por pagar" : copy.bars}</SectionTitle>
        {detail.curve ? <Curve curve={detail.curve} /> : <Months detail={detail} />}
        <Stats items={detail.stats} style={{ marginTop: 24 }} />
        {detail.mix ? (
          <>
            <SectionTitle>De qué se compone</SectionTitle>
            <SplitBar
              height={12}
              segments={[{ share: detail.mix.capital, color: color.petrol }, { share: detail.mix.interest, color: color.goldDeep }].filter(({ share }) => share)}
            />
            <SplitLegend
              items={[
                { name: `Capital · ${detail.mix.capitalText}`, color: color.petrol },
                { name: `Intereses · ${detail.mix.interestText}`, color: color.goldDeep },
              ]}
            />
          </>
        ) : null}
        <SectionTitle>Datos</SectionTitle>
        <Facts items={sourceFacts(item, card, account, category)} />
      </View>
      <LastMovements
        title={copy.movements}
        movements={movements}
        filters={{ q: item.name, period: "all" }}
        row={(movement) => {
          const line = pendingLine(movement);
          const look = { line: line ? "Pendiente" : copy.settled, lineColor: line ? color.danger : color.inkMuted, valueColor: color.ink };
          if (!line || !item.is_active) return look;
          // The button takes the place of the date, which goes under the title.
          return {
            ...look,
            mark: null,
            line: `${shortDate(movement.created_at)} · Pendiente`,
            action: { label: copy.settle, busy: settle.pending, onPress: () => settleLine(line) },
          };
        }}
      />
      <Txt size={12} color={color.inkMuted} style={{ paddingHorizontal: gutter, marginTop: 10 }}>
        {item.transaction_count > latest.length
          ? `Se muestran los ${latest.length} últimos de ${item.transaction_count}.`
          : "Cada registro es un movimiento más de tu cuenta."}
      </Txt>
    </Screen>
  );
}

/** What is left of a debt with an end. */
function Curve({ curve }: { curve: SourceCurve }) {
  const chart = debtChart(curve);
  const projection = curve.alert ? color.terracotta : color.petrol;
  return (
    <>
      <LineChart
        label={curve.note}
        points={[{ ...chart.now, label: "Hoy", text: curve.tip }]}
        node={color.petrol}
        area={{ d: chart.area, color: color.petrol, opacity: 0.18 }}
        lines={[
          { d: chart.line, color: color.petrol, width: 2, name: "Lo que queda" },
          { d: chart.projection, color: projection, width: 1.5, dash: "5 4", name: "Previsión" },
          { d: chart.limitX === null ? null : `M${chart.limitX} 0V100`, color: color.terracotta, dash: "4 3", name: curve.limitLabel },
          { d: `M0 ${chart.totalY}H100`, color: color.inkMuted, dash: "4 3" },
        ]}
        limit={{ y: chart.totalY, label: curve.totalLabel, color: color.inkMuted, start: true }}
        ticks={curve.ticks}
      />
      <Txt size={12} color={curve.alert ? color.danger : color.inkMuted} style={{ marginTop: 10 }}>{curve.note}</Txt>
    </>
  );
}

/** What has moved each month, for whatever has no end. */
function Months({ detail: { bars, expected } }: { detail: SourceDetail }) {
  if (!bars?.some((bar) => bar.amount > 0)) {
    return <Txt size={14} color={color.inkMuted}>Nada registrado todavía. Las barras empezarán con el primer movimiento.</Txt>;
  }
  return (
    <>
      <Bars
        label={bars.map((bar) => bar.text).join(", ")}
        height={120}
        expected={expected}
        items={bars.map((bar) => ({
          label: bar.label.slice(0, 1),
          amount: bar.amount,
          text: bar.amount ? euros(bar.amount).replace(" €", "") : "—",
          color: barColor[bar.tone],
          outlined: bar.tone === "pending",
        }))}
      />
      <Txt size={12} color={color.inkMuted} style={{ marginTop: 10 }}>
        {`La línea marca los ${eur(expected)} previstos; cada barra es lo que de verdad se movió ese mes.`}
      </Txt>
    </>
  );
}
