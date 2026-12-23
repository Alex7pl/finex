import { accountsSplit } from "@finex/shared/accounts/accounts.metrics.js";
import { formatMoney } from "@finex/shared/money.js";
import { StyleSheet, View } from "react-native";
import { useAccounts, useUser } from "@/data/queries";
import { ProfileButton } from "@/features/profile/ProfileButton";
import { Loading } from "@/ui/Loading";
import { Screen, ScreenTitle } from "@/ui/Screen";
import { color, gutter } from "@/ui/theme";
import { Txt } from "@/ui/Txt";

export default function Home() {
  const user = useUser();
  const accounts = useAccounts();
  if (!user.data || !accounts.data) {
    return <Screen title="Resumen"><Loading of={[user, accounts]} /></Screen>;
  }
  return (
    <Screen title="Resumen" actions={<ProfileButton />}>
      <ScreenTitle em={user.data.username} sub="Aquí tienes una vista clara de cómo va tu dinero.">Hola,</ScreenTitle>
      <View style={styles.accounts}>
        <Txt size={13} color={color.inkMuted}>Entre todas tus cuentas</Txt>
        <Txt font="serif" size={52}>{accountsSplit(accounts.data).total}</Txt>
        {accounts.data.map((account) => (
          <View key={account.id} style={styles.row} accessible>
            <Txt numberOfLines={1} style={{ flexShrink: 1 }}>{account.name}</Txt>
            <Txt font="serif" size={22}>{formatMoney(account.balance)}</Txt>
          </View>
        ))}
        {accounts.data.length === 0 ? <Txt color={color.inkMuted}>Todavía no tienes cuentas.</Txt> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  accounts: { paddingHorizontal: gutter, paddingTop: 24 },
  row: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    borderTopWidth: 1,
    borderTopColor: color.stoneLine,
  },
});
