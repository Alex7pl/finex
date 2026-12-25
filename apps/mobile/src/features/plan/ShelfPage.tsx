import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { TabHeader } from "@/features/navigation/TabHeader";
import { Stats } from "@/ui/Figures";
import { Icon, type IconName } from "@/ui/Icon";
import { Screen } from "@/ui/Screen";
import { SplitBar, SplitLegend } from "@/ui/SplitBar";
import { Tap } from "@/ui/Tap";
import { color, gutter } from "@/ui/theme";
import { Txt } from "@/ui/Txt";
import { planPages, showSection, type PlanSection } from "./plan";

interface ShelfPageProps {
  copy: (typeof planPages)[number];
  children: ReactNode;
}

const icons: Record<PlanSection, IconName> = {
  budgets: "ChartPieSlice",
  goals: "Target",
  incomes: "ArrowDownLeft",
  debts: "HandCoins",
};

/** The frame of the four sections of the plan. */
export const ShelfPage = ({ copy, children }: ShelfPageProps) => (
  <Screen header={<TabHeader title="Plan" />}>
    <View style={styles.tabs} accessibilityRole="tablist">
      {planPages.map(({ section, shelf }) => {
        const on = section === copy.section;
        return (
          <Tap
            key={section}
            onPress={() => { if (!on) showSection(section); }}
            accessibilityRole="tab"
            accessibilityLabel={shelf}
            accessibilityState={{ selected: on }}
            style={[styles.tab, on && { backgroundColor: color.petrolDeep }]}
          >
            <Icon name={icons[section]} size={21} color={on ? color.gold : color.petrol} />
            <Txt size={12} font="medium" color={on ? color.ivory : color.inkSoft} maxFontSizeMultiplier={1.1} numberOfLines={1} adjustsFontSizeToFit>
              {section === "incomes" ? "Ingresos" : shelf}
            </Txt>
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
    flexDirection: "row",
    marginHorizontal: 12,
    marginTop: 12,
    padding: 3,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  tab: {
    flexGrow: 1, flexShrink: 1, minHeight: 58, alignItems: "center", justifyContent: "center",
    gap: 4, paddingHorizontal: 4, borderRadius: 9,
  },
  total: { paddingHorizontal: gutter, paddingTop: 18 },
  stats: { marginTop: 18, paddingTop: 16, rowGap: 14, borderTopWidth: 1, borderTopColor: color.cardLine },
});
