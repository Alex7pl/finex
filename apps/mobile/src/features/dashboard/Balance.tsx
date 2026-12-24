import { balanceChart } from "@finex/shared/charts.js";
import { compactEuro } from "@finex/shared/dashboard/dashboard.metrics.js";
import type { DashboardData } from "@finex/shared/dashboard/dashboard.types.js";
import { balanceRanges, balanceSummary, widgetCopy } from "@finex/shared/dashboard/dashboard.widgets.js";
import { eur } from "@finex/shared/planning/planning.metrics.js";
import { StyleSheet, View } from "react-native";
import { openTab } from "@/features/navigation/openTab";
import { Stats } from "@/ui/Figures";
import { LineChart } from "@/ui/LineChart";
import { Door } from "@/ui/List";
import { Segmented } from "@/ui/Segmented";
import { color, gutter } from "@/ui/theme";
import { Heading, Txt } from "@/ui/Txt";
import { dashboardView } from "./useDashboard";

/** The only block over night: how much money there is and how it got there. */
export function Balance({ data }: { data: DashboardData }) {
  const { range, month, custom } = data.filters;
  const chart = balanceChart(data.balance, data.filters);
  const { label, big, line, stats } = balanceSummary(data);
  const { title, empty } = widgetCopy.balance;
  return (
    <View style={styles.root}>
      <View style={styles.top}>
        <Heading color={color.ivory} style={{ flexShrink: 1 }}>{title}</Heading>
        <Door label="Ver cuentas" tint={color.gold} onPress={() => openTab("/accounts")} />
      </View>
      <View accessible>
        <Txt size={13} color={color.mist}>{label}</Txt>
        <Txt font="serif" size={56} color={color.ivory} style={{ marginTop: 12 }}>{big}</Txt>
        <Txt size={13} color={color.gold} style={{ marginTop: 6 }}>{line}</Txt>
      </View>
      {stats ? <Stats light items={stats} size={23} style={{ marginTop: 18 }} /> : null}
      {custom ? <View style={{ height: 24 }} /> : (
        <Segmented
          dark
          label="Periodo del gráfico"
          options={balanceRanges}
          value={range}
          onChange={(next) => dashboardView.set({ ...dashboardView.get(), range: next })}
          style={{ marginTop: 20, marginBottom: 10 }}
        />
      )}
      <LineChart
        // The point being read belongs to this period.
        key={custom ? `${custom.from} ${custom.to}` : `${month} ${range}`}
        dark
        label="Cómo ha cambiado tu saldo"
        height={180}
        lines={[
          { d: chart.line, color: color.gold, width: 2, name: "Saldo" },
          { d: `M0 ${chart.initialY}H100`, color: "rgba(241,233,218,0.5)", dash: "5 5", name: "Inicio del periodo" },
        ]}
        area={{ d: chart.area, color: color.gold, opacity: 0.16 }}
        points={chart.points.map((point) => ({ ...point, text: eur(point.value) }))}
        node={color.goldLight}
        scale={chart.points.length ? chart.ticks.map(({ y, value }) => ({ y, label: compactEuro(value) })) : []}
        ticks={chart.axis.map((point) => point.label)}
        reach={chart.axis.at(-1)?.x}
        empty={empty}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: gutter, paddingTop: 22, paddingBottom: 26, backgroundColor: color.petrolDeep },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
});
