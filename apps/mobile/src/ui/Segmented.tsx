import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { Tap } from "./Tap";
import { color, target } from "./theme";
import { Txt } from "./Txt";

interface SegmentedProps<T extends string> {
  /** What is being chosen. */
  label: string;
  options: readonly { value: T; label: string; count?: number }[];
  value: T;
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
}

/** A few options in a row, one of them chosen. */
export const Segmented = <T extends string>({ label, options, value, onChange, style }: SegmentedProps<T>) => (
  <View accessibilityLabel={label} style={[styles.root, style]}>
    {options.map((option) => {
      const on = option.value === value;
      return (
        <Tap
          key={option.value}
          onPress={() => onChange(option.value)}
          accessibilityState={{ selected: on }}
          style={[styles.option, on && { backgroundColor: color.primary }]}
        >
          <Txt size={13} color={on ? color.ivory : color.inkSoft} numberOfLines={1}>{option.label}</Txt>
          {option.count === undefined ? null : (
            <Txt size={13} color={on ? color.gold : color.goldInk}>{option.count}</Txt>
          )}
        </Tap>
      );
    })}
  </View>
);

const styles = StyleSheet.create({
  root: { flexDirection: "row", borderWidth: 1, borderColor: color.stoneStrong, backgroundColor: color.surface },
  option: {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: target,
    paddingHorizontal: 6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
});
