import type { DashboardWidgetId } from "@finex/shared/dashboard/dashboard-layout.js";
import { widgetCopy } from "@finex/shared/dashboard/dashboard.widgets.js";
import { useEffect, useRef } from "react";
import { StyleSheet, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { Icon } from "@/ui/Icon";
import { Tap } from "@/ui/Tap";
import { color, fluid, target } from "@/ui/theme";
import { Txt } from "@/ui/Txt";
import { tile, type Spot } from "./grid";

interface TileProps {
  id: DashboardWidgetId;
  spot: Spot;
  figure: string;
  half: boolean;
  /** Its place among the others, in words. */
  place: string;
  /** So that not all of them sway at once. */
  phase: number;
  held: boolean;
  picked: boolean;
  /** Some tile is waiting for its new place. */
  choosing: boolean;
  onPress: () => void;
  onHold: (on: boolean) => void;
  onDrag: (at: { x: number; y: number }) => void;
  /** Without it, the widget always takes the whole row. */
  onHalf?: (half: boolean) => void;
  onRemove: () => void;
}

const slide = { duration: 320, easing: fluid };
/** How far the corner has to be pulled to change the size. */
const pull = 60;

/** A widget in miniature. All that dragging does can also be done by pressing. */
export function Tile({ id, spot, figure, half, place, phase, held, picked, choosing, onPress, onHold, onDrag, onHalf, onRemove }: TileProps) {
  const x = useSharedValue(spot.x);
  const y = useSharedValue(spot.y);
  const width = useSharedValue(spot.width);
  const start = useRef(spot);
  const startedHalf = useRef(half);

  // While it is held it follows the finger; its place changes under it.
  useEffect(() => {
    if (held) return;
    x.set(withTiming(spot.x, slide));
    y.set(withTiming(spot.y, slide));
  }, [held, spot.x, spot.y, x, y]);
  useEffect(() => width.set(withTiming(spot.width, slide)), [spot.width, width]);

  const drag = usePanGesture({
    runOnJS: true,
    minDistance: 6,
    onActivate: () => {
      start.current = spot;
      onHold(true);
    },
    onUpdate: ({ translationX, translationY }) => {
      const at = { x: start.current.x + translationX, y: start.current.y + translationY };
      x.set(at.x);
      y.set(at.y);
      onDrag(at);
    },
    onDeactivate: () => onHold(false),
  });
  const stretch = usePanGesture({
    runOnJS: true,
    minDistance: 6,
    onActivate: () => { startedHalf.current = half; },
    onUpdate: ({ translationX }) => {
      const next = startedHalf.current ? translationX < pull : translationX < -pull;
      if (next !== half) onHalf?.(next);
    },
  });

  const still = useReducedMotion() || held || choosing;
  const placed = useAnimatedStyle(() => ({ width: width.get(), transform: [{ translateX: x.get() }, { translateY: y.get() }] }));
  const { title } = widgetCopy[id];
  const night = id === "balance";
  return (
    <Animated.View style={[styles.root, held && { zIndex: 1 }, placed]}>
      <Animated.View
        // Without it iOS draws the edges of anything tilted in steps.
        shouldRasterizeIOS={!still}
        style={[
          styles.tile,
          night && { backgroundColor: color.petrolDeep, borderColor: color.petrolDeep },
          held && styles.held,
          picked && styles.picked,
          !still && [sway, { animationDelay: `${phase * -700}ms` }],
        ]}
      >
        <GestureDetector gesture={drag}>
          <Tap
            onPress={onPress}
            accessibilityLabel={`${title}, ${half ? "media fila" : "fila entera"}, ${place}`}
            accessibilityState={{ selected: picked }}
            style={styles.body}
          >
            <Txt size={13} font="semibold" color={night ? color.ivory : color.ink} numberOfLines={1} maxFontSizeMultiplier={1.1}>{title}</Txt>
            <Txt size={20} font="serif" color={night ? color.gold : color.inkMuted} numberOfLines={1} maxFontSizeMultiplier={1.1}>{figure}</Txt>
          </Tap>
        </GestureDetector>
        <Tap onPress={onRemove} accessibilityLabel={`Quitar ${title}`} style={styles.remove}>
          <View style={styles.minus}><Icon name="Minus" size={13} color={color.ivory} /></View>
        </Tap>
        {onHalf ? (
          <GestureDetector gesture={stretch}>
            <Tap
              onPress={() => onHalf(!half)}
              accessibilityLabel={`${title}: pasar a ${half ? "fila entera" : "media fila"}`}
              style={styles.corner}
            >
              <View style={styles.angle} />
            </Tap>
          </GestureDetector>
        ) : null}
      </Animated.View>
    </Animated.View>
  );
}

const sway = {
  animationName: { from: { transform: [{ rotate: "-0.45deg" }] }, to: { transform: [{ rotate: "0.45deg" }] } },
  animationDuration: "1.1s",
  animationTimingFunction: "ease-in-out",
  animationIterationCount: "infinite",
  animationDirection: "alternate",
} as const;

const styles = StyleSheet.create({
  root: { position: "absolute", left: 0, top: 0, height: tile },
  tile: { height: tile, borderWidth: 1, borderColor: color.cardLine, backgroundColor: color.surface },
  held: { transform: [{ scale: 1.04 }], boxShadow: "0 18px 34px -14px rgba(13,26,33,0.6)" },
  picked: { borderColor: color.goldDeep, boxShadow: `0 0 0 1px ${color.goldDeep}` },
  body: { flex: 1, paddingLeft: 22, paddingRight: 20, justifyContent: "center" },
  // Half out of the tile, as big as a finger.
  remove: { position: "absolute", left: -18, top: -18, width: target, height: target, alignItems: "center", justifyContent: "center" },
  minus: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: color.canvas,
    borderRadius: 12,
    backgroundColor: color.danger,
  },
  corner: { position: "absolute", right: 0, bottom: 0, width: target, height: target },
  angle: { position: "absolute", right: 4, bottom: 4, width: 16, height: 16, borderRightWidth: 3, borderBottomWidth: 3, borderColor: color.goldDeep },
});
