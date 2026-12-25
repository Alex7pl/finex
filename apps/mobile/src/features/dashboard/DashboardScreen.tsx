import type { DashboardWidgetId } from "@finex/shared/dashboard/dashboard-layout.js";
import { periodLabel } from "@finex/shared/dashboard/dashboard.range.js";
import type { DashboardData, DashboardFilters } from "@finex/shared/dashboard/dashboard.types.js";
import { monthName } from "@finex/shared/sources/sources.metrics.js";
import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { GestureDetector, useLongPressGesture } from "react-native-gesture-handler";
import { HeaderAction, TabHeader } from "@/features/navigation/TabHeader";
import { Disclosure } from "@/ui/Icon";
import { Empty } from "@/ui/List";
import { Loading } from "@/ui/Loading";
import { Screen } from "@/ui/Screen";
import { openSheet } from "@/ui/sheets";
import { Tap } from "@/ui/Tap";
import { color, target } from "@/ui/theme";
import { Txt } from "@/ui/Txt";
import { Balance } from "./Balance";
import { rowsOf } from "./grid";
import { isHalf, useLayout } from "./layout";
import { PeriodSheet } from "./PeriodSheet";
import { useDashboard } from "./useDashboard";
import { FullWidget, HalfWidget } from "./WidgetCard";

const capital = (text: string) => text[0]!.toLocaleUpperCase("es-ES") + text.slice(1);
const arrange = () => router.push("/arrange");

export function DashboardScreen() {
  const layout = useLayout();
  const { filters, data, loading, queries } = useDashboard();
  const hold = useLongPressGesture({ runOnJS: true, minDuration: 450, onActivate: arrange });
  const half = (id: DashboardWidgetId) => isHalf(layout, id);
  const header = (
    <TabHeader
      title={<PeriodPicker filters={filters} />}
      actions={data && layout.order.length ? <HeaderAction icon="PencilSimple" label="Editar el resumen" onPress={arrange} /> : null}
    />
  );
  return (
    <Screen header={header}>
      {!data ? (
        <Loading of={queries} />
      ) : layout.order.length ? (
        <GestureDetector gesture={hold}>
          <View style={[styles.rows, loading && { opacity: 0.5 }]}>
            {rowsOf(layout.order, half).map((row) => (
              <View key={row[0]} style={styles.row}>
                {row.map((id) => <Widget key={id} id={id} half={half(id)} data={data} />)}
              </View>
            ))}
          </View>
        </GestureDetector>
      ) : (
        <Empty title="Tu espacio está listo para personalizar" action={{ label: "Añadir mi primer widget", onPress: arrange }}>
          Añade los widgets que mejor encajen con la forma en que gestionas tu dinero.
        </Empty>
      )}
    </Screen>
  );
}

function Widget({ id, half, data }: { id: DashboardWidgetId; half: boolean; data: DashboardData }) {
  if (id === "balance") return <Balance data={data} />;
  return half ? <HalfWidget id={id} data={data} /> : <FullWidget id={id} data={data} />;
}

function PeriodPicker({ filters }: { filters: DashboardFilters }) {
  const { month, custom } = filters;
  const label = periodLabel(filters) ?? `${capital(monthName(month))} ${month.slice(0, 4)}`;
  return (
    <Tap
      onPress={() => openSheet(<PeriodSheet filters={filters} />)}
      accessibilityLabel={`Resumen, ${label}`}
      accessibilityHint="Elegir fechas"
      style={styles.choose}
    >
      <Txt
        font={custom ? "medium" : "serifMedium"}
        size={custom ? 15 : 27}
        accessibilityLiveRegion="polite"
        numberOfLines={custom ? 2 : 1}
        adjustsFontSizeToFit
        style={{ flexShrink: 1 }}
      >
        {label}
      </Txt>
      <Disclosure />
    </Tap>
  );
}

const styles = StyleSheet.create({
  choose: { alignSelf: "flex-start", minHeight: target, flexDirection: "row", alignItems: "center", gap: 8, paddingRight: 6 },
  // The lines between the widgets are the background showing through the gaps.
  rows: { gap: 1, paddingVertical: 1, backgroundColor: color.cardLine },
  row: { flexDirection: "row", gap: 1 },
});
