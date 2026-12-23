import type { DashboardData } from "@finex/shared/dashboard/dashboard.types.js";
import { widgetCopy } from "@finex/shared/dashboard/dashboard.widgets.js";
import { StyleSheet, View } from "react-native";
import { tint } from "@/features/plan/look";
import { Stats } from "@/ui/Figures";
import { Icon } from "@/ui/Icon";
import { Door } from "@/ui/List";
import { Orb } from "@/ui/Orb";
import { SplitBar } from "@/ui/SplitBar";
import { Tap } from "@/ui/Tap";
import { color, gutter } from "@/ui/theme";
import { Heading, Txt } from "@/ui/Txt";
import { widgets } from "./widgets";

interface WidgetProps {
  id: keyof typeof widgets;
  data: DashboardData;
}

/** A widget that takes the whole row: its figures and everything behind them. */
export function FullWidget({ id, data }: WidgetProps) {
  const { open, view: read } = widgets[id];
  const { title, door, empty } = widgetCopy[id];
  const view = read(data);
  return (
    <View style={styles.full}>
      <View style={styles.top}>
        <Heading style={{ flexShrink: 1 }}>{title}</Heading>
        <Door label={door ?? title} onPress={() => open(data)} />
      </View>
      {view ? (
        <>
          <View accessible>
            {view.label ? <Txt size={13} color={color.inkMuted} style={{ marginTop: 12 }}>{view.label}</Txt> : null}
            {view.big ? <Txt font="serif" size={42} style={{ marginTop: 2 }}>{view.big}</Txt> : null}
            {view.line ? <Txt size={13} color={tint(view.alert)} style={{ marginTop: 4 }}>{view.line}</Txt> : null}
          </View>
          {view.stats ? <Stats items={view.stats} size={23} style={{ marginTop: 14 }} /> : null}
          {view.body}
        </>
      ) : (
        <Txt size={14} color={color.inkMuted} style={{ marginTop: 12 }}>{empty}</Txt>
      )}
    </View>
  );
}

/** A widget that takes half a row: its picture and one figure. All of it goes to its screen. */
export function HalfWidget({ id, data }: WidgetProps) {
  const { open, view: read } = widgets[id];
  const { title, empty } = widgetCopy[id];
  const view = read(data);
  const { orb, segments, big } = view?.half ?? {};
  return (
    <Tap onPress={() => open(data)} style={styles.half}>
      <View style={styles.halfTop}>
        <Txt size={14} font="semibold" style={{ flexShrink: 1 }}>{title}</Txt>
        <Icon name="CaretRight" size={13} color={color.petrol} />
      </View>
      {orb ? <View style={{ marginTop: 16 }}><Orb size={64} {...orb} /></View> : null}
      {segments?.length ? <View style={{ marginTop: 24 }}><SplitBar segments={segments} /></View> : null}
      <View style={[styles.halfFigure, view && { marginTop: "auto" }]}>
        {view ? <Txt font="serif" size={27}>{big ?? view.big}</Txt> : null}
        <Txt size={12} color={view ? tint(view.alert) : color.inkMuted}>{view ? view.line : empty}</Txt>
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  full: { flex: 1, paddingHorizontal: gutter, paddingTop: 24, paddingBottom: 26, backgroundColor: color.surface },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  half: { flex: 1, paddingTop: 18, paddingBottom: 18, paddingLeft: gutter, paddingRight: 14, backgroundColor: color.surface },
  halfTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 },
  halfFigure: { paddingTop: 14, gap: 4 },
});
