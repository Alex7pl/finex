import { useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Svg, { Line, Path } from "react-native-svg";
import { color } from "./theme";
import { Txt } from "./Txt";

/* Draws the geometry of `@finex/shared/charts`: a box of 100 by 100 stretched over the plot. Only
   the lines are SVG; the texts are laid out over it, so they keep their shape. */

interface ChartLine {
  /** Nothing to draw when empty. */
  d: string | null | undefined;
  color: string;
  width?: number;
  dash?: string;
  /** What it is, in the legend. */
  name?: string;
}

interface LineChartProps {
  /** What it shows, for screen readers. */
  label: string;
  /** The first one goes on top of the others. */
  lines: readonly ChartLine[];
  area: { d: string; color: string; opacity: number };
  points: readonly { x: number; y: number; label: string; text: string }[];
  /** Mark of the point being read. */
  node: string;
  /** Written under its line, on the left; over it and on the right when the curve starts from there. */
  limit?: { y: number; label: string; color: string; start?: boolean };
  /** Labels under the plot, evenly spread over the part of it they reach (0–100). */
  ticks: readonly string[];
  reach?: number;
  /** Amounts at the left of the plot, each with its line. */
  scale?: readonly { y: number; label: string }[];
  /** Over night. */
  dark?: boolean;
  /** Replaces the points when there are none. */
  empty?: string;
  height?: number;
}

const day = { quiet: color.inkMuted, base: color.stoneStrong, tip: color.primary, eyebrow: color.gold, text: color.ivory };
const night = { quiet: color.mist, base: "transparent", tip: color.ivory, eyebrow: color.goldInk, text: color.primary };

export function LineChart({ label, lines, area, points, node, limit, ticks, reach = 100, scale = [], dark, empty, height = 200 }: LineChartProps) {
  const look = dark ? night : day;
  const inset = scale.length ? { marginLeft: 58 } : null;
  const [picked, setPicked] = useState<number | null>(null);
  const width = useRef(1);
  const last = points.length - 1;
  const at = Math.min(picked ?? last, last);
  const point = points[at];

  /** Reads the point closest to where the finger is. */
  function pick(x: number) {
    const place = (x / width.current) * 100;
    let best = 0;
    points.forEach((item, index) => {
      if (Math.abs(item.x - place) < Math.abs(points[best]!.x - place)) best = index;
    });
    setPicked(best);
  }
  const drag = usePanGesture({
    enabled: points.length > 1,
    runOnJS: true,
    activeOffsetX: [-6, 6],
    failOffsetY: [-10, 10],
    onBegin: ({ x }) => pick(x),
    onUpdate: ({ x }) => pick(x),
  });

  return (
    <View>
      <GestureDetector gesture={drag}>
        <View
          onLayout={({ nativeEvent }) => { width.current = nativeEvent.layout.width; }}
          accessible
          accessibilityRole={points.length > 1 ? "adjustable" : "image"}
          accessibilityLabel={label}
          accessibilityValue={{ text: point ? `${point.label}: ${point.text}` : empty }}
          accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
          onAccessibilityAction={({ nativeEvent }) =>
            setPicked(Math.max(0, Math.min(last, at + (nativeEvent.actionName === "increment" ? 1 : -1))))
          }
          style={[styles.plot, inset, { height, borderBottomColor: look.base }]}
        >
          <Svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%" style={StyleSheet.absoluteFill}>
            {scale.map(({ y }) => (
              <Path key={y} d={`M0 ${y}H100`} stroke="rgba(241,233,218,0.12)" vectorEffect="non-scaling-stroke" />
            ))}
            <Path d={area.d} fill={area.color} fillOpacity={area.opacity} />
            {[...lines].reverse().map((line, index) =>
              line.d ? (
                <Path
                  key={index}
                  d={line.d}
                  fill="none"
                  stroke={line.color}
                  strokeWidth={line.width ?? 1}
                  strokeDasharray={line.dash}
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              ) : null,
            )}
          </Svg>
          {scale.map(({ y, label: amount }) => (
            <Txt key={y} size={11} color={look.quiet} numberOfLines={1} style={[styles.amount, { top: `${y}%` }]}>{amount}</Txt>
          ))}
          {limit ? (
            <Txt
              size={12}
              color={limit.color}
              style={[styles.limit, limit.start ? { right: 0, bottom: `${100 - limit.y}%` } : { left: 0, top: `${limit.y}%` }]}
            >
              {limit.label}
            </Txt>
          ) : null}
          {point ? (
            <>
              <View style={[styles.reading, { left: `${point.x}%`, backgroundColor: node }]} />
              <View style={[styles.node, { left: `${point.x}%`, top: `${point.y}%`, backgroundColor: node }]} />
              {/* Close to the edges it stops following the point, not to be cut. */}
              <View style={[styles.tip, { left: `${Math.max(32, Math.min(68, point.x))}%`, backgroundColor: look.tip }]}>
                <Txt size={12} color={look.eyebrow}>{point.label}</Txt>
                <Txt size={12} color={look.text}>{point.text}</Txt>
              </View>
            </>
          ) : (
            <View style={styles.empty}>
              <Txt size={14} color={look.quiet} style={{ textAlign: "center" }}>{empty}</Txt>
            </View>
          )}
        </View>
      </GestureDetector>
      <View style={[styles.ticks, inset]}>
        <View style={[styles.tickRow, { width: `${reach}%` }]}>
          {ticks.map((tick, index) => <Txt key={index} size={11} color={look.quiet}>{tick}</Txt>)}
        </View>
      </View>
      <View style={styles.legend}>
        {lines.map((line) =>
          line.d && line.name ? (
            <View key={line.name} style={styles.key}>
              <Svg width={16} height={2}>
                <Line x1={0} x2={16} y1={1} y2={1} stroke={line.color} strokeWidth={2} strokeDasharray={line.dash} />
              </Svg>
              <Txt size={12} color={look.quiet}>{line.name}</Txt>
            </View>
          ) : null,
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  plot: { marginTop: 34, borderBottomWidth: 1 },
  amount: { position: "absolute", right: "100%", width: 58, transform: [{ translateY: "-50%" }] },
  limit: { position: "absolute", marginVertical: 3 },
  reading: { position: "absolute", top: 0, bottom: 0, width: 1, opacity: 0.6 },
  node: { position: "absolute", width: 11, height: 11, marginLeft: -5, marginTop: -5, borderRadius: 6, boxShadow: "0 0 10px rgba(221,191,138,0.8)" },
  tip: {
    position: "absolute",
    bottom: "100%",
    marginBottom: 6,
    transform: [{ translateX: "-50%" }],
    paddingHorizontal: 9,
    paddingVertical: 5,
    flexDirection: "row",
    gap: 7,
  },
  empty: { ...StyleSheet.absoluteFill, paddingHorizontal: 24, alignItems: "center", justifyContent: "center" },
  ticks: { marginTop: 6 },
  // Early in the month its days take hardly any room: their labels still need some.
  tickRow: { minWidth: 150, flexDirection: "row", justifyContent: "space-between" },
  legend: { marginTop: 10, flexDirection: "row", flexWrap: "wrap", columnGap: 14, rowGap: 4 },
  key: { flexDirection: "row", alignItems: "center", gap: 6 },
});
