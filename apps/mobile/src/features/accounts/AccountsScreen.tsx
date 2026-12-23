import { accountsSplit } from "@finex/shared/accounts/accounts.metrics.js";
import type { UpdatedAccount } from "@finex/shared/accounts/accounts.schema.js";
import { shortDate } from "@finex/shared/dates.js";
import { formatMoney } from "@finex/shared/money.js";
import { transferRoute } from "@finex/shared/movements/movements.format.js";
import { TransactionList } from "@finex/shared/transactions/transactions.schema.js";
import { StyleSheet, View } from "react-native";
import { useAccounts } from "@/data/queries";
import { useApi } from "@/data/query";
import { openMovements } from "@/features/movements/filters";
import { MovementDetailSheet } from "@/features/movements/MovementDetailSheet";
import { ProfileButton } from "@/features/profile/ProfileButton";
import { AddArch, Arch } from "@/ui/Arch";
import { Icon } from "@/ui/Icon";
import { Empty, Row, RowDate, SectionTitle } from "@/ui/List";
import { Loading } from "@/ui/Loading";
import { Screen, ScreenTitle } from "@/ui/Screen";
import { openSheet } from "@/ui/sheets";
import { Tap } from "@/ui/Tap";
import { color, gutter, target } from "@/ui/theme";
import { Txt } from "@/ui/Txt";
import { AccountMenu } from "./AccountMenu";
import { AccountSheet } from "./AccountSheet";
import { Arcade } from "./Arcade";
import { TransferSheet } from "./TransferSheet";

export function AccountsScreen() {
  const accounts = useAccounts();
  const transfers = useApi("/transactions?internalTransfer=true&limit=6&sortOrder=desc", TransactionList);
  if (!accounts.data) return <Screen title="Cuentas"><Loading of={[accounts]} /></Screen>;

  const list = accounts.data;
  const { total, share } = accountsSplit(list);
  const canMove = list.length > 1;
  const openMenu = (account: UpdatedAccount) => openSheet(<AccountMenu account={account} canMove={canMove} />);
  return (
    <Screen title="Cuentas" eyebrow={list.length === 1 ? "1 cuenta" : `${list.length} cuentas`} actions={<ProfileButton />}>
      <ScreenTitle em="cuentas" sub="Dónde está tu dinero, y cómo moverlo entre tus cuentas.">Tus</ScreenTitle>
      <View style={styles.total} accessible>
        <Txt size={13} font="medium" color={color.inkMuted}>Total en tus cuentas</Txt>
        <Txt font="serif" size={52} style={{ marginTop: 4 }}>{total}</Txt>
      </View>
      {list.length ? <Arcade accounts={list} share={share} onPress={openMenu} /> : null}

      <SectionTitle style={styles.section}>Cuentas</SectionTitle>
      <View style={styles.list}>
        {list.map((account) => (
          <View key={account.id} style={styles.account}>
            <View style={styles.accountTop}>
              <Arch color={account.color} width={30} height={40} />
              <View style={{ flex: 1 }}>
                <Txt font="semibold" numberOfLines={1}>{account.name}</Txt>
                <Txt size={12} color={color.inkMuted}>{share(account)} % del total</Txt>
              </View>
              <Txt font="serif" size={28} color={account.balance.startsWith("-") ? color.danger : color.ink}>{formatMoney(account.balance)}</Txt>
              <Tap onPress={() => openMenu(account)} accessibilityLabel={`Opciones de ${account.name}`} style={styles.more}>
                <Icon name="DotsThree" size={24} color={color.inkSoft} />
              </Tap>
            </View>
            {canMove ? (
              <Tap
                onPress={() => openSheet(<TransferSheet fromId={account.id} />)}
                accessibilityLabel={`Mover dinero de ${account.name}`}
                style={styles.move}
              >
                <Icon name="ArrowsLeftRight" size={18} color={color.petrol} />
                <Txt size={14} color={color.petrol}>Mover dinero</Txt>
              </Tap>
            ) : null}
          </View>
        ))}
        <Tap onPress={() => openSheet(<AccountSheet />)} style={styles.add}>
          <AddArch />
          <View>
            <Txt font="semibold">Añadir una cuenta</Txt>
            <Txt size={12} color={color.inkMuted}>{list.length ? "Con su nombre y su color" : "Crea tu primera cuenta para empezar"}</Txt>
          </View>
        </Tap>
      </View>

      <SectionTitle style={styles.section} link={{ label: "Ver todas", onPress: () => openMovements({ kind: "transfer" }) }}>
        Últimas transferencias
      </SectionTitle>
      {!transfers.data ? (
        <Loading of={[transfers]} />
      ) : transfers.data.items.length ? (
        <View style={styles.transfers}>
          {transfers.data.items.map((transfer) => (
            <Row
              key={transfer.id}
              mark={<RowDate>{shortDate(transfer.created_at)}</RowDate>}
              title={transferRoute(transfer)}
              line={transfer.description || "Sin concepto"}
              value={formatMoney(transfer.amount.replace(/^-/, ""))}
              onPress={() => openSheet(<MovementDetailSheet id={transfer.id} />)}
            />
          ))}
        </View>
      ) : (
        <Empty>Aún no has movido dinero entre tus cuentas.</Empty>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  total: { paddingHorizontal: gutter, paddingTop: 24 },
  section: { paddingHorizontal: gutter },
  list: { borderTopWidth: 1, borderTopColor: color.cardLine, backgroundColor: color.surface },
  account: { paddingTop: 14, paddingBottom: 10, paddingLeft: gutter, paddingRight: 8, borderBottomWidth: 1, borderBottomColor: color.cardLine },
  accountTop: { flexDirection: "row", alignItems: "center", gap: 14 },
  more: { width: target, height: target, marginLeft: -8, alignItems: "center", justifyContent: "center" },
  move: { alignSelf: "flex-start", marginLeft: 44, minHeight: target, flexDirection: "row", alignItems: "center", gap: 8 },
  add: {
    paddingHorizontal: gutter,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    borderBottomWidth: 1,
    borderBottomColor: color.cardLine,
    backgroundColor: color.parchment,
  },
  transfers: { paddingHorizontal: gutter, paddingVertical: 4, backgroundColor: color.surface },
});
