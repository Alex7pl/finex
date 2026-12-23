import { StyleSheet, View } from "react-native";
import { DashedLine } from "./DashedLine";
import { color } from "./theme";
import { Txt } from "./Txt";

interface Bar {
  label: string;
  amount: number;
  /** The amount as it is written next to the bar. */
  text: string;
  color: string;
  /** Only its outline: money that has not moved yet. */
  outlined?: boolean;
}

interface BarsProps {
  /** All of it in words, for screen readers. */
  label: string;
  items: readonly Bar[];
  /** Height of the tallest one. */
  height: number;
  /** Amount to compare them with. */
  expected?: number;
}

/** Space next to each bar for its amount. */
const head = 18;
/** Space under them for their labels. */
const foot = 18;

export function Bars({ label, items, height, expected }: BarsProps) {
  const tallest = Math.max(1, expected ?? 0, ...items.map((item) => Math.abs(item.amount)));
  const size = (amount: number) => Math.round((Math.abs(amount) / tallest) * height);
  const lowest = Math.max(0, ...items.filter((item) => item.amount < 0).map((item) => size(item.amount)));
  /** Room under the base line, for what is below zero. */
  const below = lowest ? lowest + head : 0;
  const amount = (item: Bar) => (
    <Txt size={10} color={color.inkSoft} numberOfLines={1} maxFontSizeMultiplier={1.1} style={styles.amount}>{item.text}</Txt>
  );
  const bar = (item: Bar) => (
    <View
      style={[
        styles.bar,
        { height: size(item.amount) },
        item.outlined ? { borderWidth: 1, borderStyle: "dashed", borderColor: item.color } : { backgroundColor: item.color },
      ]}
    />
  );
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={[styles.root, { gap: items.length > 8 ? 4 : 8 }]}>
      {items.map((item, index) => (
        <View key={index} style={{ flex: 1 }}>
          <View style={[styles.column, { height: height + head }]}>
            {item.amount < 0 ? null : <>{amount(item)}{bar(item)}</>}
          </View>
          <View style={{ height: below }}>
            {item.amount < 0 ? <>{bar(item)}{amount(item)}</> : null}
          </View>
          <Txt size={11} color={color.inkMuted} numberOfLines={1} maxFontSizeMultiplier={1.1} style={styles.label}>{item.label}</Txt>
        </View>
      ))}
      {expected ? (
        <View style={[styles.expected, { bottom: foot + below + size(expected) }]}><DashedLine color={color.goldInk} /></View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: "row" },
  column: { justifyContent: "flex-end", borderBottomWidth: 1, borderBottomColor: color.stoneStrong },
  bar: { width: "100%", maxWidth: 72, alignSelf: "center" },
  // Amounts can be wider than their bar.
  amount: { marginHorizontal: -8, marginVertical: 2, textAlign: "center" },
  label: { height: foot, lineHeight: foot + 2, textAlign: "center" },
  expected: { position: "absolute", left: 0, right: 0 },
});
