import { UpdatedAccount } from "@finex/shared/accounts/accounts.schema.js";
import { cents, decimal, formatMoney } from "@finex/shared/money.js";
import { UserProfile } from "@finex/shared/users/users.schema.js";
import { Schema } from "effect";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "../api";
import { color, font } from "../theme";

const loadHome = async () => {
  const [user, accounts] = await Promise.all([
    api.request("/users/me", UserProfile),
    api.request("/accounts", Schema.Array(UpdatedAccount)),
  ]);
  return { user, accounts };
};

export default function Home() {
  const insets = useSafeAreaInsets();
  const [data, setData] = useState<Awaited<ReturnType<typeof loadHome>> | null>(null);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await loadHome());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  const total = data?.accounts.reduce((sum, account) => sum + cents(account.balance), 0n);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={color.goldInk} />}
    >
      {failed ? (
        <Text style={styles.error} accessibilityRole="alert">
          No hemos podido cargar tus datos. Desliza hacia abajo para intentarlo de nuevo.
        </Text>
      ) : null}

      {data && total !== undefined ? (
        <>
          <Text style={styles.greeting}>Hola, {data.user.username}</Text>
          <Text style={styles.eyebrow}>Saldo total</Text>
          <Text style={styles.total} adjustsFontSizeToFit numberOfLines={1}>{formatMoney(decimal(total))}</Text>
          {data.accounts.map((account) => (
            <View key={account.id} style={styles.row} accessible>
              <Text style={styles.account} numberOfLines={1}>{account.name}</Text>
              <Text style={styles.amount}>{formatMoney(account.balance)}</Text>
            </View>
          ))}
          {data.accounts.length === 0 ? <Text style={styles.greeting}>Todavía no tienes cuentas.</Text> : null}
        </>
      ) : failed ? null : (
        <ActivityIndicator color={color.goldInk} accessibilityLabel="Cargando" />
      )}

      <Pressable onPress={api.logout} accessibilityRole="button" style={styles.logout}>
        <Text style={styles.logoutText}>Cerrar sesión</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.background },
  content: { flexGrow: 1, paddingHorizontal: 24 },
  error: { marginBottom: 20, fontFamily: font.sans, fontSize: 15, lineHeight: 21, color: color.danger },
  greeting: { fontFamily: font.sans, fontSize: 16, color: color.inkMuted },
  eyebrow: {
    marginTop: 28,
    fontFamily: font.mono,
    fontSize: 11,
    letterSpacing: 1.5,
    textTransform: "uppercase",
    color: color.goldInk,
  },
  // Cormorant defaults to old-style figures, which make amounts hard to read.
  total: { marginTop: 4, marginBottom: 24, fontFamily: font.serif, fontSize: 52, fontVariant: ["lining-nums"], color: color.ink },
  row: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    borderTopWidth: 1,
    borderTopColor: color.stoneLine,
  },
  account: { flexShrink: 1, fontFamily: font.sans, fontSize: 16, color: color.ink },
  amount: { fontFamily: font.semibold, fontSize: 16, fontVariant: ["tabular-nums"], color: color.ink },
  logout: { minHeight: 48, marginTop: "auto", alignItems: "center", justifyContent: "center" },
  logoutText: { fontFamily: font.semibold, fontSize: 15, color: color.primary },
});
