import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useDerivedValue, withTiming } from "react-native-reanimated";
import { Arch } from "./Arch";
import { Icon } from "./Icon";
import { Tap } from "./Tap";
import { cinema, color } from "./theme";
import { Txt } from "./Txt";

interface PickRowProps {
  label: string;
  value: string;
  /** Arch before the value; `null` is one without its own colour. */
  arch?: string | null;
  onPress: () => void;
}

/** A field whose value is chosen in another sheet. */
export const PickRow = ({ label, value, arch, onPress }: PickRowProps) => (
  <Tap onPress={onPress} accessibilityLabel={`${label}: ${value}`} style={styles.row}>
    <View style={{ flex: 1 }}>
      <Txt size={12} color={color.inkMuted}>{label}</Txt>
      <View style={styles.value}>
        {arch === undefined ? null : <Arch color={arch} />}
        <Txt size={16} numberOfLines={1} style={{ flexShrink: 1 }}>{value}</Txt>
      </View>
    </View>
    <Icon name="CaretRight" size={16} color={color.inkMuted} />
  </Tap>
);

interface ToggleProps {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}

export function Toggle({ label, hint, value, onChange }: ToggleProps) {
  const x = useDerivedValue(() => withTiming(value ? 20 : 0, { duration: 250, easing: cinema }));
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  return (
    <Tap
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={label}
      accessibilityHint={hint}
      style={styles.row}
    >
      <View style={{ flex: 1 }}>
        <Txt size={16}>{label}</Txt>
        {hint ? <Txt size={12} color={color.inkMuted}>{hint}</Txt> : null}
      </View>
      <View style={[styles.track, { backgroundColor: value ? color.petrol : color.stoneStrong }]}>
        <Animated.View style={[styles.knob, knob]} />
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 62,
    paddingVertical: 9,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: color.border,
  },
  value: { marginTop: 2, flexDirection: "row", alignItems: "center", gap: 8 },
  track: { width: 48, height: 28, padding: 3, borderRadius: 14 },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: color.field },
});
