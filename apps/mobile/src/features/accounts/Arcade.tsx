import type { UpdatedAccount } from "@finex/shared/accounts/accounts.schema.js";
import { cents, formatMoney } from "@finex/shared/money.js";
import { StyleSheet, View } from "react-native";
import { Arch } from "@/ui/Arch";
import { Tap } from "@/ui/Tap";
import { color } from "@/ui/theme";
import { Txt } from "@/ui/Txt";

interface ArcadeProps {
  accounts: readonly UpdatedAccount[];
  share: (account: UpdatedAccount) => number;
  onPress: (account: UpdatedAccount) => void;
}

/** The accounts as arches at sunset, each as tall as the money it holds. */
export function Arcade({ accounts, share, onPress }: ArcadeProps) {
  const held = accounts.map((account) => Math.max(0, Number(cents(account.balance))));
  const most = Math.max(1, ...held);
  return (
    <View style={styles.scene}>
      <View style={styles.sun} />
      <View style={styles.arches}>
        {accounts.map((account, index) => {
          const amount = held[index]!;
          return (
            <Tap
              key={account.id}
              onPress={() => onPress(account)}
              accessibilityLabel={`${account.name}: ${formatMoney(account.balance)}`}
              style={styles.account}
            >
              {amount ? <View style={styles.shadow} /> : null}
              <Arch
                width={44}
                height={34 + (amount / most) * 110}
                color={account.color}
                // Without money there is only an outline.
                line={amount ? undefined : account.color}
              />
              <View style={styles.label}>
                <Txt size={12} font="semibold" color={color.ivory}>{account.balance.startsWith("-") ? "Debe" : `${share(account)} %`}</Txt>
                <Txt size={11} color={color.ivory} numberOfLines={1}>{account.name}</Txt>
              </View>
            </Tap>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scene: {
    height: 248,
    marginTop: 14,
    overflow: "hidden",
    justifyContent: "flex-end",
    backgroundImage: "linear-gradient(180deg, #f3ede1 0%, #ecd9b4 46%, #d9b27f 70%, #a55a35 70%, #7a3a22 86%, #4a2216 100%)",
  },
  sun: {
    position: "absolute",
    right: 26,
    top: 20,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundImage: "radial-gradient(circle at 34% 28%, #f4e4be 0%, #d7b67c 45%, #b38a4e 100%)",
    boxShadow: "0 0 34px 8px rgba(244,228,190,0.8)",
  },
  arches: { paddingHorizontal: 14, flexDirection: "row", alignItems: "flex-end", gap: 6 },
  account: { flex: 1, maxWidth: 96, alignItems: "center" },
  shadow: {
    position: "absolute",
    left: "50%",
    bottom: 54,
    width: 70,
    height: 16,
    marginLeft: -8,
    backgroundImage: "linear-gradient(90deg, rgba(43,20,12,0.6), rgba(43,20,12,0))",
    transform: [{ skewX: "-58deg" }],
  },
  label: { height: 54, paddingTop: 8, alignSelf: "stretch", alignItems: "center" },
});
