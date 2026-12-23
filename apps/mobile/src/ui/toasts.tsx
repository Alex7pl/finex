import { AccessibilityInfo, StyleSheet, View } from "react-native";
import Animated, { FadeInUp, FadeOut, LinearTransition } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { createStore } from "@/store";
import { color } from "./theme";
import { Txt } from "./Txt";

/** The same tones and times as the web's notifications. */
const tones = {
  success: { time: 3000, dot: color.gold },
  info: { time: 4000, dot: "#a9c6c4" },
  warning: { time: 5000, dot: "#e2a37c" },
  error: { time: 6000, dot: "#e2a37c" },
};

const toasts = createStore<readonly { key: number; text: string; dot: string }[]>([]);
let lastKey = 0;

export function toast(text: string, tone: keyof typeof tones = "success") {
  const key = ++lastKey;
  const { time, dot } = tones[tone];
  toasts.set([...toasts.get(), { key, text, dot }].slice(-3));
  AccessibilityInfo.announceForAccessibility(text);
  setTimeout(() => toasts.set(toasts.get().filter((item) => item.key !== key)), time);
}

/** Goes once, over the sheets. */
export function ToastHost() {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="none" style={[styles.host, { top: insets.top + 7 }]}>
      {toasts.use().map(({ key, text, dot }) => (
        <Animated.View key={key} entering={FadeInUp.duration(400)} exiting={FadeOut} layout={LinearTransition} style={styles.toast}>
          <View style={[styles.dot, { backgroundColor: dot }]} />
          <Txt size={14} color={color.ivory} style={{ flex: 1 }}>{text}</Txt>
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  host: { position: "absolute", left: 16, right: 16, gap: 8 },
  toast: {
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderColor: "rgba(221,191,138,0.35)",
    backgroundColor: color.nightSoft,
    boxShadow: "0 18px 40px -18px rgba(13,26,33,0.8)",
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
