import type { OutcomeCell } from "@finex/shared/money.js";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { color } from "./theme";
import { Txt } from "./Txt";

interface StatItem {
  label: string;
  value: string;
  note?: string | null;
  alert?: boolean;
}

/** Figures in two columns, each with its label. */
export const Stats = ({ items, size = 26, light, style }: {
  items: readonly StatItem[];
  size?: number;
  /** Over night. */
  light?: boolean;
  style?: StyleProp<ViewStyle>;
}) => (
  <View style={[styles.stats, style]}>
    {items.map((item) => (
      <View key={item.label} style={styles.stat} accessible>
        <Txt size={12} color={light ? color.mist : color.inkMuted}>{item.label}</Txt>
        <Txt font="serif" size={size} color={light ? color.ivory : color.ink} style={{ marginTop: 2 }}>{item.value}</Txt>
        {item.note ? (
          <Txt size={12} color={item.alert ? color.danger : color.inkMuted} style={{ marginTop: 3 }}>{item.note}</Txt>
        ) : null}
      </View>
    ))}
  </View>
);

/** How things will be once the form is saved. */
export const Outcome = ({ cells }: { cells: readonly OutcomeCell[] }) =>
  cells.length ? (
    <View style={styles.outcome} accessibilityLiveRegion="polite">
      {cells.map((cell) => (
        <View key={cell.label} style={styles.cell} accessible>
          <Txt size={12} color={color.parchmentInk}>{cell.label}</Txt>
          <Txt font="serif" size={25} color={cell.alert ? color.danger : color.ink} style={{ marginTop: 3 }}>{cell.value}</Txt>
          {cell.note ? <Txt size={12} color={color.parchmentInk} style={{ marginTop: 3 }}>{cell.note}</Txt> : null}
        </View>
      ))}
    </View>
  ) : null;

/** Name and value, one under the other. */
export const Facts = ({ items }: { items: readonly (readonly [name: string, value: string])[] }) => (
  <View>
    {items.map(([name, value]) => (
      <View key={name} style={styles.fact} accessible>
        <Txt size={14} color={color.inkMuted}>{name}</Txt>
        <Txt size={14} style={{ flexShrink: 1, textAlign: "right" }}>{value}</Txt>
      </View>
    ))}
  </View>
);

const styles = StyleSheet.create({
  stats: { flexDirection: "row", flexWrap: "wrap", rowGap: 18 },
  stat: { width: "50%", paddingRight: 16 },
  outcome: {
    marginTop: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 16,
    rowGap: 12,
    borderWidth: 1,
    borderColor: color.parchmentLine,
    backgroundColor: color.parchment,
  },
  cell: { flexGrow: 1, flexBasis: 130 },
  fact: {
    minHeight: 44,
    paddingVertical: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 20,
    borderBottomWidth: 1,
    borderBottomColor: color.stoneLine,
  },
});
