import type { ReactElement, ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ProfileButton } from "@/features/profile/ProfileButton";
import { Icon, type IconName } from "@/ui/Icon";
import { Tap } from "@/ui/Tap";
import { color, gutter, target } from "@/ui/theme";
import { Txt } from "@/ui/Txt";

/** The title can itself be a control, like the period in the summary. */
export function TabHeader({ title, actions }: { title: string | ReactElement; actions?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top }}>
      <View style={styles.bar}>
        <View style={{ flex: 1 }}>
          {typeof title === "string" ? (
            <Txt font="serifMedium" size={28} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit style={{ letterSpacing: -0.4 }}>
              {title}
            </Txt>
          ) : title}
        </View>
        {actions}
        <ProfileButton />
      </View>
    </View>
  );
}

interface HeaderActionProps {
  icon: IconName;
  label: string;
  onPress: () => void;
  count?: number;
}

export const HeaderAction = ({ icon, label, onPress, count }: HeaderActionProps) => (
  <Tap
    onPress={onPress}
    accessibilityLabel={count ? `${label}, ${count} ${count === 1 ? "activo" : "activos"}` : label}
    style={styles.action}
  >
    <Icon name={icon} size={22} color={color.petrol} />
    {count ? (
      <View style={styles.badge}>
        <Txt font="semibold" size={11} color={color.ivory} maxFontSizeMultiplier={1}>{count}</Txt>
      </View>
    ) : null}
  </Tap>
);

const styles = StyleSheet.create({
  bar: {
    minHeight: 60,
    paddingLeft: gutter,
    paddingRight: 14,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: color.border,
  },
  action: { width: target, height: target, alignItems: "center", justifyContent: "center" },
  badge: {
    position: "absolute", right: 0, top: 0, minWidth: 17, height: 17, borderRadius: 9,
    paddingHorizontal: 3, backgroundColor: color.petrol, alignItems: "center", justifyContent: "center",
  },
});
