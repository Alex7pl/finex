import { cents, formatMoney, signedMoney } from "@finex/shared/money.js";
import { movementsCommands } from "@finex/shared/movements/movements.commands.js";
import {
  balanceLabel,
  filterTokens,
  periods,
  type MovementFilters,
  type MovementKind,
} from "@finex/shared/movements/movements.filters.js";
import { groupByDay } from "@finex/shared/movements/movements.format.js";
import type { TransactionListItem } from "@finex/shared/transactions/transactions.schema.js";
import { useScrollToTop } from "expo-router";
import { useEffect, useRef } from "react";
import { ActivityIndicator, SectionList, StyleSheet, View } from "react-native";
import { useAccounts, useBudgets, useCategories } from "@/data/queries";
import { useAction } from "@/data/query";
import { AccountSheet } from "@/features/accounts/AccountSheet";
import { ProfileButton } from "@/features/profile/ProfileButton";
import { Button } from "@/ui/Button";
import { Icon } from "@/ui/Icon";
import { Empty } from "@/ui/List";
import { Loading } from "@/ui/Loading";
import { ScreenBar, ScreenTitle, useRefresh, useScrolled } from "@/ui/Screen";
import { SearchField } from "@/ui/SearchField";
import { Segmented } from "@/ui/Segmented";
import { openSheet } from "@/ui/sheets";
import { Tap } from "@/ui/Tap";
import { color, gutter, target } from "@/ui/theme";
import { Heading, Txt } from "@/ui/Txt";
import { changeFilters, clearFilters, filterCount, listView, movementFilters, openMovements } from "./filters";
import { FiltersSheet } from "./FiltersSheet";
import { kindLook } from "./kind";
import { SwipeableMovement } from "./MovementRow";
import { useMovements } from "./useMovements";

/** Coming from another screen with other filters starts over, from the first row. */
export const MovementsScreen = () => <Movements key={listView.use()} />;

interface Day {
  key: string;
  label: string;
}

function Movements() {
  const accounts = useAccounts();
  const { list, summary, filters } = useMovements();
  const { scrolled, onScroll } = useScrolled();
  const refresh = useRefresh();
  const settle = useAction(movementsCommands.settle);
  const rows = useRef<SectionList<TransactionListItem, Day>>(null);
  useScrollToTop(useRef({ scrollToTop: () => rows.current?.getScrollResponder()?.scrollTo({ y: 0 }) }));

  const offset = useRef(0);
  const firstPage = list.data?.pages[0];
  // When rows appear or go, React Native leaves the sticky dates misplaced until something scrolls.
  useEffect(() => {
    if (!offset.current) return;
    const nudge = setTimeout(() => rows.current?.getScrollResponder()?.scrollTo({ y: offset.current + 1, animated: false }), 100);
    return () => clearTimeout(nudge);
  }, [firstPage]);

  const movements = list.data?.pages.flatMap((page) => page.items) ?? [];
  const byAmount = filters.sort === "amount" && movements.length > 0;
  const days = byAmount
    ? [{ key: "amount", label: "De mayor a menor importe", data: movements }]
    : groupByDay(movements).map(({ key, label, items }) => ({ key, label, data: items }));
  const eyebrow = periods.find((period) => period.value === filters.period)?.label;

  const empty =
    !list.data || !accounts.data ? (
      <Loading of={[list, accounts]} />
    ) : accounts.data.length ? (
      <Empty
        title="Nada con estos filtros"
        action={{ label: "Quitar todos los filtros", onPress: () => openMovements({ period: "all" }) }}
      >
        Prueba a ampliar el periodo o a quitar algún filtro.
      </Empty>
    ) : (
      <Empty title="Aquí verás cada movimiento" action={{ label: "Añadir una cuenta", onPress: () => openSheet(<AccountSheet />) }}>
        Crea antes una cuenta: los movimientos entran y salen de ella.
      </Empty>
    );

  return (
    <View style={{ flex: 1, backgroundColor: color.canvas }}>
      <ScreenBar title="Movimientos" eyebrow={eyebrow} scrolled={scrolled} actions={<ProfileButton />} />
      <SectionList<TransactionListItem, Day>
        ref={rows}
        sections={days}
        keyExtractor={(movement) => movement.id}
        renderItem={({ item }) => <SwipeableMovement movement={item} onSettle={settle.run} />}
        renderSectionHeader={({ section }) => (
          <Txt size={12} font="semibold" color={color.inkMuted} accessibilityRole="header" style={styles.day}>{section.label}</Txt>
        )}
        stickySectionHeadersEnabled
        ListHeaderComponent={
          <>
            <ScreenTitle em="movimientos" sub="Qué entra, qué sale, en qué cuenta se nota y para qué objetivo cuenta.">Tus</ScreenTitle>
            {accounts.data?.length === 0 ? null : (
              <Controls summary={summary} total={firstPage?.total} shown={filters} />
            )}
          </>
        }
        ListEmptyComponent={empty}
        ListFooterComponent={list.isFetchingNextPage ? <ActivityIndicator color={color.goldInk} style={{ marginTop: 20 }} /> : undefined}
        onEndReached={() => { if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage(); }}
        onScroll={(event) => { offset.current = event.nativeEvent.contentOffset.y; onScroll(event); }}
        scrollEventThrottle={32}
        refreshControl={refresh}
        contentContainerStyle={{ paddingBottom: 28 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

interface ControlsProps {
  summary: ReturnType<typeof useMovements>["summary"];
  total: number | undefined;
  /** The filters the list has applied: without half-written amounts. */
  shown: MovementFilters;
}

/** Everything over the list: search, period, figures and the filters that are set. */
function Controls({ summary, total, shown }: ControlsProps) {
  const filters = movementFilters.use();
  const { data: accounts = [] } = useAccounts();
  const { data: budgets } = useBudgets();
  const { data: categories = [] } = useCategories();
  const tokens = filterTokens({ ...shown, q: filters.q }, { accounts, budgets: budgets?.items ?? [], categories });
  const count = filterCount(shown);
  return (
    <View style={styles.controls}>
      <SearchField
        label="Buscar movimientos"
        placeholder="Concepto, cuenta, presupuesto…"
        value={filters.q}
        onChange={(q) => changeFilters({ q })}
      />
      <Segmented label="Periodo" options={periods} value={filters.period} onChange={(period) => changeFilters({ period })} />
      <View style={styles.tiles}>
        <Tile label="Entradas" kind="income" value={summary && formatMoney(summary.income)} count={summary?.counts.income} />
        <Tile label="Salidas" kind="expense" value={summary && formatMoney(summary.expense)} count={summary?.counts.expense} />
        <Tile
          label="Balance"
          kind={null}
          value={summary && (cents(summary.net) > 0n ? signedMoney(cents(summary.net)) : formatMoney(summary.net))}
          count={summary && summary.counts.income + summary.counts.expense + summary.counts.transfer}
        />
        <Tile label="Movido entre cuentas" kind="transfer" value={summary && formatMoney(summary.moved)} count={summary?.counts.transfer} />
      </View>
      <Button
        kind="secondary"
        icon="SlidersHorizontal"
        label={count ? `Filtros · ${count}` : "Más filtros"}
        onPress={() => openSheet(<FiltersSheet />)}
      />
      {tokens.length ? (
        <View style={styles.tokens}>
          {tokens.map(({ label, clear }) => (
            <Tap key={label} onPress={() => changeFilters(clear)} accessibilityLabel={`Quitar filtro ${label}`} style={styles.token}>
              <Txt size={13} color={color.petrolDeep} numberOfLines={1} style={{ flexShrink: 1 }}>{label}</Txt>
              <Icon name="X" size={14} color={color.petrolDeep} />
            </Tap>
          ))}
          <Tap onPress={clearFilters} style={styles.clear}>
            <Txt size={13} color={color.petrol} style={{ textDecorationLine: "underline" }}>Limpiar todo</Txt>
          </Tap>
        </View>
      ) : null}
      {total ? (
        <View style={{ marginTop: 14 }}>
          <Heading>{total === 1 ? "1 movimiento" : `${total.toLocaleString("es-ES")} movimientos`}</Heading>
          <Txt size={12} color={color.inkMuted} style={{ marginTop: 2 }}>{balanceLabel(filters.accounts, accounts)}, después de cada movimiento</Txt>
        </View>
      ) : null}
    </View>
  );
}

/** A figure that shows only its movements when pressed, and all of them again the second time. */
function Tile({ label, value, count, kind }: { label: string; value?: string; count?: number; kind: MovementKind | null }) {
  const chosen = movementFilters.use().kind;
  const on = kind !== null && chosen === kind;
  return (
    <Tap
      onPress={() => changeFilters({ kind: on ? null : kind })}
      accessibilityState={{ selected: on }}
      style={[styles.tile, on && { backgroundColor: color.primary }]}
    >
      <View style={styles.tileTop}>
        <Txt size={12} color={on ? color.gold : color.inkMuted} style={{ flexShrink: 1 }}>{label}</Txt>
        <Txt size={12} color={on ? color.gold : color.goldInk}>{count ?? ""}</Txt>
      </View>
      <Txt font="serif" size={24} color={on ? color.ivory : kind ? kindLook[kind].color : color.ink} style={{ marginTop: 6 }}>{value ?? "—"}</Txt>
    </Tap>
  );
}

const styles = StyleSheet.create({
  controls: { paddingHorizontal: gutter, paddingTop: 20, paddingBottom: 10, gap: 10 },
  day: { paddingHorizontal: gutter, paddingVertical: 9, backgroundColor: color.canvas },
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: 1, borderWidth: 1, borderColor: color.cardLine, backgroundColor: color.cardLine },
  tile: { flexGrow: 1, flexBasis: "49%", minHeight: 78, padding: 12, backgroundColor: color.surface },
  tileTop: { flexDirection: "row", justifyContent: "space-between", gap: 6 },
  tokens: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  token: { minHeight: target, maxWidth: "100%", paddingLeft: 12, paddingRight: 10, flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: color.petrolSoft },
  clear: { minHeight: target, paddingHorizontal: 8, justifyContent: "center" },
});
