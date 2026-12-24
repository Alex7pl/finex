import type { DashboardWidgetId } from "@finex/shared/dashboard/dashboard-layout.js";
import { periodLabel } from "@finex/shared/dashboard/dashboard.range.js";
import type { DashboardData, DashboardFilters } from "@finex/shared/dashboard/dashboard.types.js";
import { madridMonth, monthLabel, shiftMonth } from "@finex/shared/dates.js";
import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { GestureDetector, useLongPressGesture } from "react-native-gesture-handler";
import { ProfileButton } from "@/features/profile/ProfileButton";
import { Icon } from "@/ui/Icon";
import { Empty } from "@/ui/List";
import { Loading } from "@/ui/Loading";
import { Screen, ScreenTitle } from "@/ui/Screen";
import { openSheet } from "@/ui/sheets";
import { Tap } from "@/ui/Tap";
import { color, gutter, target } from "@/ui/theme";
import { Txt } from "@/ui/Txt";
import { Balance } from "./Balance";
import { rowsOf } from "./grid";
import { isHalf, useLayout } from "./layout";
import { PeriodSheet } from "./PeriodSheet";
import { showPeriod, useDashboard } from "./useDashboard";
import { FullWidget, HalfWidget } from "./WidgetCard";

const longDay = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Madrid" });
const capital = (text: string) => text[0]!.toLocaleUpperCase("es-ES") + text.slice(1);
const arrange = () => router.push("/arrange");

export function DashboardScreen() {
  const layout = useLayout();
  const { filters, data, loading, queries } = useDashboard();
  const hold = useLongPressGesture({ runOnJS: true, minDuration: 450, onActivate: arrange });
  const today = capital(longDay.format(new Date()));
  if (!data) {
    return (
      <Screen title="Resumen" eyebrow={today} actions={<ProfileButton />}>
        <Loading of={queries} />
      </Screen>
    );
  }

  const half = (id: DashboardWidgetId) => isHalf(layout, id);
  return (
    <Screen
      title="Resumen"
      eyebrow={today}
      actions={
        <>
          {layout.order.length ? (
            <Tap onPress={arrange} accessibilityLabel="Editar el resumen" style={styles.edit}>
              <Txt color={color.petrol}>Editar</Txt>
            </Tap>
          ) : null}
          <ProfileButton />
        </>
      }
    >
      <ScreenTitle em={data.user.username} sub="Aquí tienes una vista clara de cómo va tu dinero.">Hola,</ScreenTitle>
      <PeriodPicker filters={filters} />
      {layout.order.length ? (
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

/** A month, with its arrows, or the dates chosen by hand. The future has no summary: the current month is the last one. */
function PeriodPicker({ filters }: { filters: DashboardFilters }) {
  const { month, custom } = filters;
  const current = madridMonth(new Date());
  const go = (offset: number) => {
    const next = shiftMonth(month, offset);
    showPeriod({ month: next === current ? null : next });
  };
  const last = month >= current;
  const choose = (label: string) => (
    <Tap onPress={() => openSheet(<PeriodSheet filters={filters} />)} accessibilityHint="Elegir fechas" style={styles.choose}>
      <Icon name="CalendarBlank" size={18} />
      <Txt font="medium" accessibilityLiveRegion="polite">{label}</Txt>
    </Tap>
  );
  if (custom) {
    return (
      <View style={styles.month}>
        <View style={styles.step} />
        {choose(periodLabel(filters)!)}
        <Tap onPress={() => showPeriod({ month: month === madridMonth(new Date()) ? null : month })} accessibilityLabel="Volver a ver por meses" style={styles.step}>
          <Icon name="X" size={18} />
        </Tap>
      </View>
    );
  }
  return (
    <View style={styles.month}>
      <Tap onPress={() => go(-1)} accessibilityLabel="Mes anterior" style={styles.step}>
        <Icon name="CaretLeft" size={18} />
      </Tap>
      {choose(capital(monthLabel(month)))}
      <Tap onPress={() => go(1)} disabled={last} accessibilityLabel="Mes siguiente" accessibilityState={{ disabled: last }} style={[styles.step, last && { opacity: 0.3 }]}>
        <Icon name="CaretRight" size={18} />
      </Tap>
    </View>
  );
}

const styles = StyleSheet.create({
  edit: { minHeight: target, paddingHorizontal: 12, justifyContent: "center" },
  month: {
    marginHorizontal: gutter,
    marginVertical: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: color.stoneStrong,
    backgroundColor: color.surface,
  },
  choose: { flex: 1, minHeight: 46, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  step: { width: 52, height: 46, alignItems: "center", justifyContent: "center" },
  // The lines between the widgets are the background showing through the gaps.
  rows: { gap: 1, paddingVertical: 1, backgroundColor: color.cardLine },
  row: { flexDirection: "row", gap: 1 },
});
