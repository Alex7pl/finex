import { dashboardWidgetIds, type DashboardWidgetId } from "@finex/shared/dashboard/dashboard-layout.js";
import type { DashboardData } from "@finex/shared/dashboard/dashboard.types.js";
import { balanceSummary, widgetCopy } from "@finex/shared/dashboard/dashboard.widgets.js";
import { router } from "expo-router";
import { useState } from "react";
import { Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import { Button } from "@/ui/Button";
import { MenuRow, SectionTitle } from "@/ui/List";
import { Screen } from "@/ui/Screen";
import { color, gutter } from "@/ui/theme";
import { toast } from "@/ui/toasts";
import { Txt } from "@/ui/Txt";
import { dropAt, pack, tile } from "./grid";
import { add, canBeHalf, isHalf, move, remove, resetLayout, setHalf, setOrder, useLayout } from "./layout";
import { Tile } from "./Tile";
import { useDashboard } from "./useDashboard";
import { widgets } from "./widgets";

/** Android takes a swipe from the last 30 points of the screen as "back", and the corners are pulled from there. */
const side = Platform.OS === "android" ? 32 : gutter;

/** The figure that tells a widget from the others. */
function figure(id: DashboardWidgetId, data: DashboardData) {
  if (id === "balance") return balanceSummary(data).big;
  const view = widgets[id].view(data);
  return view?.half.big ?? view?.big ?? "Sin datos";
}

/** The whole summary in miniature: every widget is in the place it will have. */
export function ArrangeScreen() {
  const layout = useLayout();
  const { data } = useDashboard();
  const width = useWindowDimensions().width - 2 * side;
  /** The tile under the finger. */
  const [held, setHeld] = useState<DashboardWidgetId | null>(null);
  /** The tile that was pressed and waits for the place it has to take. */
  const [picked, setPicked] = useState<DashboardWidgetId | null>(null);

  const { order } = layout;
  const half = (id: DashboardWidgetId) => isHalf(layout, id);
  const { spots, free, height } = pack(order, half, width);
  const target = held && spots.get(held);
  const left = dashboardWidgetIds.filter((id) => !order.includes(id));

  function press(id: DashboardWidgetId, index: number) {
    if (picked && picked !== id) move(picked, index);
    setPicked(picked ? null : id);
  }

  return (
    <Screen
      title="Organiza tu resumen"
      titled
      footer={
        <>
          <Button kind="secondary" label="Restablecer" onPress={() => { resetLayout(); setPicked(null); toast("Resumen restablecido."); }} />
          <Button grow label="Listo" onPress={() => router.back()} />
        </>
      }
    >
      <View style={{ paddingHorizontal: side, paddingTop: 12 }}>
        <Txt size={14} color={color.inkMuted} accessibilityLiveRegion="polite" style={styles.hint}>
          {!order.length
            ? "Tu resumen está vacío. Añade los widgets que quieras ver."
            : picked
              ? `Ahora toca el widget en cuyo sitio quieres poner «${widgetCopy[picked].title}».`
              : "Arrastra un widget para moverlo. Estira su esquina para que ocupe media fila o la fila entera."}
        </Txt>
        <View style={{ height }}>
          {free.map((spot) => (
            <View key={spot.y} style={[styles.free, { left: spot.x, top: spot.y, width: spot.width }]}>
              <Txt size={12} color={color.inkMuted}>Aquí cabe otro</Txt>
            </View>
          ))}
          {target ? <View style={[styles.free, styles.target, { left: target.x, top: target.y, width: target.width }]} /> : null}
          {/* Always in the same order, so that each one slides to its new place. */}
          {dashboardWidgetIds.map((id) => {
            const spot = spots.get(id);
            const index = order.indexOf(id);
            return spot ? (
              <Tile
                key={id}
                id={id}
                spot={spot}
                figure={data ? figure(id, data) : ""}
                half={half(id)}
                place={`puesto ${index + 1} de ${order.length}`}
                phase={index % 3}
                held={held === id}
                picked={picked === id}
                choosing={picked !== null}
                onPress={() => press(id, index)}
                onHold={(on) => { setHeld(on ? id : null); setPicked(null); }}
                onDrag={(at) => {
                  const next = dropAt(order, id, at, half, width);
                  if (next.some((other, place) => other !== order[place])) setOrder(next);
                }}
                onHalf={canBeHalf(id) ? (on) => setHalf(id, on) : undefined}
                onRemove={() => { remove(id); setPicked(null); }}
              />
            ) : null;
          })}
        </View>
        {left.length ? (
          <>
            <SectionTitle style={{ paddingTop: 14, paddingBottom: 4 }}>Fuera del resumen</SectionTitle>
            {left.map((id) => (
              <MenuRow
                key={id}
                icon={id === "balance" ? "ChartLineUp" : widgets[id].icon}
                label={widgetCopy[id].title}
                hint={widgetCopy[id].description}
                end="Añadir"
                onPress={() => add(id)}
              />
            ))}
          </>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hint: { minHeight: 42, marginBottom: 20 },
  free: {
    position: "absolute",
    height: tile,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: color.stoneStrong,
  },
  target: { borderColor: color.goldDeep, backgroundColor: color.parchment },
});
