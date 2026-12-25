import { useQueryClient } from "@tanstack/react-query";
import { useScrollToTop } from "expo-router";
import { useRef, useState, type ReactElement, type ReactNode } from "react";
import { RefreshControl, ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from "react-native";
import Animated, { useAnimatedStyle, useDerivedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon } from "./Icon";
import { Tap } from "./Tap";
import { color, gutter, target } from "./theme";
import { Txt } from "./Txt";

/** Pulling down asks the API again for everything on screen. */
export function useRefresh() {
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  async function refresh() {
    setRefreshing(true);
    await queryClient.refetchQueries({ type: "active" });
    setRefreshing(false);
  }
  return <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={color.goldInk} />;
}

interface ScreenBarProps {
  title: string;
  scrolled: boolean;
  back?: { label: string; onPress: () => void };
}

function ScreenBar({ title, scrolled, back }: ScreenBarProps) {
  const insets = useSafeAreaInsets();
  const progress = useDerivedValue(() => withTiming(scrolled ? 1 : 0, { duration: 200 }));
  const shown = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const hidden = useAnimatedStyle(() => ({ opacity: 1 - progress.get() }));
  return (
    <View style={[styles.bar, { paddingTop: insets.top }]}>
      <View style={styles.barRow}>
        {back ? (
          <Tap onPress={back.onPress} accessibilityLabel={`Volver a ${back.label}`} style={styles.back}>
            <Icon name="CaretLeft" color={color.petrol} />
            <Animated.View style={hidden}><Txt color={color.petrol}>{back.label}</Txt></Animated.View>
          </Tap>
        ) : null}
        <Animated.View pointerEvents="none" style={[styles.barTitle, shown]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Txt size={16} font="semibold" numberOfLines={1}>{title}</Txt>
        </Animated.View>
      </View>
      <Animated.View style={[styles.barLine, shown]} />
    </View>
  );
}

interface ScreenTitleProps {
  children: string;
  sub?: string;
}

export const ScreenTitle = ({ children, sub }: ScreenTitleProps) => (
  <View style={{ paddingHorizontal: gutter, paddingTop: 4 }}>
    <Txt font="serif" size={44} style={{ letterSpacing: -0.6 }} accessibilityRole="header">
      {children}
    </Txt>
    {sub ? <Txt size={14} color={color.inkMuted} style={{ marginTop: 8 }}>{sub}</Txt> : null}
  </View>
);

type ScreenProps = ({ header: ReactElement } | Omit<ScreenBarProps, "scrolled">) & {
  background?: string;
  /** Actions that stay in sight. */
  footer?: ReactNode;
  children: ReactNode;
};

/** A page that scrolls under its bar. */
export function Screen({ background = color.canvas, footer, children, ...bar }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const [scrolled, setScrolled] = useState(false);
  const onScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => setScrolled(nativeEvent.contentOffset.y > 48);
  const refresh = useRefresh();
  const scroll = useRef<ScrollViewInstance>(null);
  // Pressing the tab that is already open.
  useScrollToTop(scroll);
  return (
    <View style={{ flex: 1, backgroundColor: background }}>
      {"header" in bar ? bar.header : <ScreenBar {...bar} scrolled={!bar.back || scrolled} />}
      <ScrollView
        ref={scroll}
        onScroll={"back" in bar ? onScroll : undefined}
        scrollEventThrottle={32}
        refreshControl={refresh}
        contentContainerStyle={{ paddingBottom: 28 }}
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
      {footer ? (
        <View style={[styles.footer, { backgroundColor: background, paddingBottom: Math.max(insets.bottom, 16) }]}>{footer}</View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { zIndex: 1 },
  barRow: { height: 48, paddingLeft: gutter, paddingRight: 14, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  barTitle: { position: "absolute", left: 90, right: 90, alignItems: "center" },
  barLine: { position: "absolute", left: 0, right: 0, bottom: 0, height: 1, backgroundColor: color.border },
  back: { minWidth: target, height: target, marginLeft: -12, flexDirection: "row", alignItems: "center", gap: 4 },
  footer: { flexDirection: "row", gap: 8, paddingHorizontal: gutter, paddingTop: 12, borderTopWidth: 1, borderTopColor: color.border },
});
