import type { ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { Arch } from "./Arch";
import { Tap, type TapProps } from "./Tap";
import { color, target } from "./theme";
import { Txt } from "./Txt";

interface ChipProps extends TapProps {
  label: string;
  /** Arch before the label; `null` is one without its own colour. */
  arch?: string | null;
  on?: boolean;
}

export const Chip = ({ label, arch, on, style, ...props }: ChipProps) => (
  <Tap
    accessibilityState={on === undefined ? undefined : { selected: on }}
    {...props}
    style={[styles.chip, on && { borderColor: color.petrol, backgroundColor: color.field, boxShadow: `inset 0 0 0 1px ${color.petrol}` }, style]}
  >
    {arch === undefined ? null : <Arch color={arch} />}
    <Txt size={14}>{label}</Txt>
  </Tap>
);

export const Chips = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => (
  <View style={[styles.chips, style]}>{children}</View>
);

const styles = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    minHeight: target,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: color.stoneStrong,
  },
});
