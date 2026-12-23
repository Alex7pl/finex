import { StyleSheet, View } from "react-native";
import { color } from "./theme";
import { Txt } from "./Txt";

interface Segment {
  share: number;
  color: string;
}

/** How something splits, each part as wide as its share. Decorative: the figures are always written next to it. */
export const SplitBar = ({ segments, height = 10 }: { segments: readonly Segment[]; height?: number }) => (
  <View style={[styles.bar, { height }]}>
    {segments.map((segment, index) => (
      <View key={index} style={{ flexGrow: segment.share, flexBasis: 0, minWidth: 2, backgroundColor: segment.color }} />
    ))}
  </View>
);

export const SplitLegend = ({ items }: { items: readonly { name: string; color: string }[] }) => (
  <View style={styles.legend}>
    {items.map((item, index) => (
      <View key={index} style={styles.item}>
        <View style={{ width: 8, height: 8, backgroundColor: item.color }} />
        <Txt size={12} color={color.inkSoft} style={{ flexShrink: 1 }}>{item.name}</Txt>
      </View>
    ))}
  </View>
);

const styles = StyleSheet.create({
  bar: { flexDirection: "row", gap: 2 },
  legend: { marginTop: 10, flexDirection: "row", flexWrap: "wrap", columnGap: 14, rowGap: 4 },
  item: { flexDirection: "row", alignItems: "center", gap: 6 },
});
