import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { ProfileButton } from "@/features/profile/ProfileButton";
import { Stats } from "@/ui/Figures";
import { Screen, ScreenTitle } from "@/ui/Screen";
import { SplitBar, SplitLegend } from "@/ui/SplitBar";
import { Tap } from "@/ui/Tap";
import { color, gutter } from "@/ui/theme";
import { Txt } from "@/ui/Txt";
import { planPages, showSection } from "./plan";

interface ShelfPageProps {
  copy: (typeof planPages)[number];
  eyebrow?: string;
  children: ReactNode;
}

/** The frame of the four sections of the plan. */
export const ShelfPage = ({ copy, eyebrow, children }: ShelfPageProps) => (
  <Screen title={copy.shelf} eyebrow={eyebrow} actions={<ProfileButton />}>
    <ScreenTitle em={copy.many} sub={copy.description}>Tus</ScreenTitle>
    <View style={styles.tabs}>
      {planPages.map(({ section, shelf }) => {
        const on = section === copy.section;
        return (
          <Tap
            key={section}
            onPress={() => { if (!on) showSection(section); }}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={[styles.tab, on && { borderBottomColor: color.goldDeep }]}
          >
            <Txt size={14} font={on ? "semibold" : "sans"} color={on ? color.ink : color.inkMuted} maxFontSizeMultiplier={1.1}>{shelf}</Txt>
          </Tap>
        );
      })}
    </View>
    {children}
  </Screen>
);

interface TotalProps {
  label: string;
  total: string;
  stats: readonly { label: string; value: string }[];
  segments: readonly { name: string; share: number; color: string }[];
}

/** What a whole section adds up to, and how it splits. */
export const Total = ({ label, total, stats, segments }: TotalProps) => (
  <View style={styles.total}>
    <View accessible>
      <Txt size={13} font="medium" color={color.inkMuted}>{label}</Txt>
      <Txt font="serif" size={52} style={{ marginTop: 4 }}>{total}</Txt>
    </View>
    {stats.length ? <Stats items={stats} size={23} style={styles.stats} /> : null}
    {segments.length ? (
      <View style={{ marginTop: 18 }}>
        <SplitBar segments={segments} />
        <SplitLegend items={segments} />
      </View>
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  tabs: {
    marginTop: 14,
    marginHorizontal: gutter,
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: color.cardLine,
  },
  tab: { minHeight: 46, marginBottom: -1, justifyContent: "center", borderBottomWidth: 2, borderBottomColor: "transparent" },
  total: { paddingHorizontal: gutter, paddingTop: 24 },
  stats: { marginTop: 18, paddingTop: 16, rowGap: 14, borderTopWidth: 1, borderTopColor: color.cardLine },
});
