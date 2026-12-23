import { router, usePathname } from "expo-router";
import { TabList, Tabs, TabSlot, TabTrigger } from "expo-router/ui";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { useAnimatedStyle, useDerivedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAccounts } from "@/data/queries";
import { NewMovementSheet } from "@/features/movements/MovementSheet";
import { Icon, type IconName } from "@/ui/Icon";
import { openSheet } from "@/ui/sheets";
import { Tap, type TapProps } from "@/ui/Tap";
import { cinema, color } from "@/ui/theme";
import { toast } from "@/ui/toasts";
import { Txt } from "@/ui/Txt";

const tabs = [
  { name: "index", href: "/", label: "Resumen", icon: "SquaresFour" },
  { name: "movements", href: "/movements", label: "Movimientos", icon: "Receipt" },
  { name: "accounts", href: "/accounts", label: "Cuentas", icon: "Wallet" },
] as const;
/** Tabs before the arch of "new movement", which takes a place of its own. */
const before = 2;

const trigger = ({ name, href, label, icon }: (typeof tabs)[number]) => (
  <TabTrigger key={name} name={name} href={href} asChild>
    <TabButton label={label} icon={icon} />
  </TabTrigger>
);

/** The main screens. The router only finds triggers written right inside its list. */
export function MainTabs() {
  const insets = useSafeAreaInsets();
  return (
    <Tabs>
      <TabSlot />
      <TabList style={[styles.bar, { height: 56 + insets.bottom }]}>
        <View style={styles.line} />
        <Node />
        {tabs.slice(0, before).map(trigger)}
        <NewMovementButton />
        {tabs.slice(before).map(trigger)}
      </TabList>
    </Tabs>
  );
}

/** The light that runs along the thread to the open tab. */
function Node() {
  const { width } = useWindowDimensions();
  const section = usePathname().split("/")[1] || "index";
  const index = Math.max(0, tabs.findIndex((tab) => tab.name === section));
  const place = index < before ? index : index + 1;
  const x = useDerivedValue(() => withTiming(((place + 0.5) * width) / (tabs.length + 1), { duration: 500, easing: cinema }));
  const moved = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  return <Animated.View style={[styles.node, moved]} />;
}

/** `isFocused` and the press come from the trigger around it. */
function TabButton({ label, icon, isFocused, onPress }: { label: string; icon: IconName; isFocused?: boolean } & Pick<TapProps, "onPress">) {
  const ink = isFocused ? color.ivory : "#a9b2af";
  return (
    <Tap onPress={onPress} accessibilityRole="tab" accessibilityState={{ selected: !!isFocused }} style={styles.tab}>
      <Icon name={icon} size={23} color={ink} />
      <Txt size={11} color={ink} maxFontSizeMultiplier={1.1} numberOfLines={1}>{label}</Txt>
    </Tap>
  );
}

function NewMovementButton() {
  const { data: accounts } = useAccounts();
  function press() {
    if (accounts?.length === 0) {
      toast("Crea antes una cuenta.", "warning");
      router.navigate("/accounts");
    } else openSheet(<NewMovementSheet />);
  }
  return (
    <View style={styles.tab}>
      <Tap onPress={press} accessibilityLabel="Nuevo movimiento" style={styles.plus}>
        <Icon name="Plus" size={26} color={color.primary} />
      </Tap>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "flex-start", justifyContent: "flex-start", backgroundColor: color.nightSoft },
  line: { position: "absolute", left: 0, right: 0, top: 0, height: 1, backgroundColor: "rgba(221,191,138,0.45)" },
  node: {
    position: "absolute",
    left: -4.5,
    top: -4,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: color.gold,
    boxShadow: "0 0 10px rgba(221,191,138,0.8)",
  },
  tab: { flex: 1, height: 56, alignItems: "center", justifyContent: "center", gap: 3 },
  plus: {
    position: "absolute",
    top: -18,
    width: 56,
    height: 68,
    paddingTop: 8,
    alignItems: "center",
    justifyContent: "center",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundImage: "linear-gradient(180deg, #f4e4be, #ddbf8a 45%, #b38a4e)",
    boxShadow: "0 0 24px rgba(221,191,138,0.35)",
  },
});
