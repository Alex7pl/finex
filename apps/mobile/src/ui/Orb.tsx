import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { DashedLine } from "./DashedLine";
import { sphere } from "./gradients";
import { cinema, color } from "./theme";

export interface OrbProps {
  /** How full it is, 0–100. */
  fill: number;
  size: number;
  tone?: keyof typeof sphere;
  /** Past its limit, or on hold. */
  dashed?: boolean;
  /** Level where it should be today. */
  pace?: number | null;
}

/** A sphere that fills up like a glass. Decorative: the text next to it always says how full it is. */
export function Orb({ fill, size, tone = "gold", dashed, pace }: OrbProps) {
  const level = useSharedValue(0);
  useEffect(() => {
    level.set(withTiming((Math.max(0, Math.min(100, fill)) / 100) * size, { duration: 900, easing: cinema }));
  }, [level, fill, size]);
  const filled = useAnimatedStyle(() => ({ height: level.get() }));
  const circle = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View style={{ width: size, height: size }}>
      <View style={[circle, { overflow: "hidden", backgroundColor: "#e3d6bc" }]}>
        <Animated.View style={[styles.level, filled]}>
          <View style={[circle, styles.sphere, { backgroundImage: sphere[tone] }]} />
        </Animated.View>
      </View>
      <View
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: size / 2, borderWidth: 1, borderColor: dashed ? color.terracotta : color.goldDeep, borderStyle: dashed ? "dashed" : "solid" },
        ]}
      />
      {pace === null || pace === undefined ? null : (
        <View style={[styles.pace, { bottom: (Math.max(0, Math.min(100, pace)) / 100) * size }]}>
          <DashedLine color={color.ink} halo />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  level: { position: "absolute", left: 0, right: 0, bottom: 0, overflow: "hidden" },
  sphere: { position: "absolute", left: 0, bottom: 0 },
  pace: { position: "absolute", left: -5, right: -5 },
});
