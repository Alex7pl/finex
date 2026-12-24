import { useRef } from "react";
import { StyleSheet, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import { useSharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { color as palette, target } from "./theme";

interface SliderProps {
  label: string;
  value: number;
  max: number;
  step: number;
  color: string;
  /** Part of the value already taken, 0–100, drawn in gold. */
  inside?: number;
  /** The value as a screen reader says it. */
  text: string;
  onChange: (value: number) => void;
}

/** A value along a line. It only answers to sideways drags, so the page still scrolls from it. */
export function Slider({ label, value, max, step, color, inside = 0, text, onChange }: SliderProps) {
  const width = useSharedValue(1);
  const last = useSharedValue(-1);
  // The gesture outlives the render it was made in.
  const change = useRef(onChange);
  change.current = onChange;
  const report = (next: number) => change.current(next);
  const drag = usePanGesture({
    activeOffsetX: [-6, 6],
    failOffsetY: [-10, 10],
    onActivate: () => last.set(-1),
    onUpdate: ({ x }) => {
      const next = Math.round((Math.max(0, Math.min(1, x / width.get())) * max) / step) * step;
      if (next === last.get()) return;
      last.set(next);
      scheduleOnRN(report, next);
    },
  });
  const share = `${Math.min(100, (value / max) * 100)}%` as const;
  return (
    <GestureDetector gesture={drag}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={({ nativeEvent }) => onChange(value + (nativeEvent.actionName === "increment" ? step : -step))}
        onLayout={({ nativeEvent }) => width.set(Math.max(1, nativeEvent.layout.width))}
        style={styles.root}
      >
        <View style={styles.track}>
          <View style={{ width: share, height: 5, backgroundColor: color }}>
            <View style={{ width: `${inside}%`, height: 5, backgroundColor: palette.goldDeep }} />
          </View>
        </View>
        <View style={[styles.thumb, { left: share, backgroundColor: color }]} />
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  root: { height: target, justifyContent: "center" },
  track: { height: 5, backgroundColor: palette.stoneLine },
  thumb: {
    position: "absolute",
    width: 18,
    height: 24,
    marginLeft: -9,
    borderWidth: 2,
    borderColor: palette.field,
    borderTopLeftRadius: 9,
    borderTopRightRadius: 9,
    boxShadow: "0 1px 4px rgba(27,34,38,0.35)",
  },
});
