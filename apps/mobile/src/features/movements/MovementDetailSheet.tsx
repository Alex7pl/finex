import { formatMoney } from "@finex/shared/money.js";
import { movementsCommands } from "@finex/shared/movements/movements.commands.js";
import {
  balanceEffects,
  endpoints,
  kindLabel,
  longDate,
  movementTitle,
  stateLabel,
  transactionAmount,
  type Endpoint,
} from "@finex/shared/movements/movements.format.js";
import { TransactionDetail } from "@finex/shared/transactions/transactions.schema.js";
import { StyleSheet, View } from "react-native";
import { useAction, useApi } from "@/data/query";
import { CategoryPicker } from "@/features/categories/CategoryPicker";
import { Arch } from "@/ui/Arch";
import { Button } from "@/ui/Button";
import { Facts } from "@/ui/Figures";
import { SectionTitle } from "@/ui/List";
import { Loading } from "@/ui/Loading";
import { PickRow } from "@/ui/PickRow";
import { openSheet, Sheet, useSheet } from "@/ui/sheets";
import { color } from "@/ui/theme";
import { Txt } from "@/ui/Txt";
import { DeleteMovementSheet } from "./DeleteMovementSheet";
import { movementFilters, openMovements } from "./filters";
import { kindLook } from "./kind";
import { EditMovementSheet } from "./MovementSheet";

export function MovementDetailSheet({ id }: { id: string }) {
  const movement = useApi(`/transactions/${id}`, TransactionDetail);
  if (!movement.data) return <Sheet title="Movimiento"><Loading of={[movement]} /></Sheet>;
  return <Detail movement={movement.data} />;
}

function Detail({ movement }: { movement: TransactionDetail }) {
  const { swap } = useSheet();
  const settle = useAction(movementsCommands.settle);
  const categorize = useAction(movementsCommands["set-category"]);
  const { from, to } = endpoints(movement);
  const { kind, category } = movement;
  return (
    <Sheet
      eyebrow={`${kindLabel(kind)} · ${stateLabel(movement.state)}`}
      title={movementTitle(movement)}
      footer={
        <>
          <Button grow icon="PencilSimple" label="Editar" onPress={() => swap(<EditMovementSheet id={movement.id} />)} />
          <Button grow kind="secondary" icon="Trash" label="Eliminar" onPress={() => swap(<DeleteMovementSheet movement={movement} />)} />
        </>
      }
    >
      <Txt size={13} color={color.inkMuted}>{longDate(movement.created_at)}</Txt>
      <Txt font="serif" size={50} color={kindLook[kind].color}>{transactionAmount(movement)}</Txt>

      <SectionTitle style={{ paddingTop: 18 }}>De dónde sale y a dónde va</SectionTitle>
      <Ends items={from} />
      <View style={styles.thread}><View style={styles.node} /></View>
      <Ends items={to} />

      <SectionTitle aside={movement.splits.length === 1 ? "1 línea" : `${movement.splits.length} líneas`}>Cómo se reparte</SectionTitle>
      <View style={styles.box}>
        {movement.splits.map((line, index) => {
          const done = line.state === "Completed";
          return (
            <View key={line.id} style={[styles.line, index > 0 && styles.divided]}>
              <View style={styles.lineTop}>
                <Arch color={line.account.color} />
                <Txt font="medium" numberOfLines={1} style={{ flex: 1 }}>{line.account.name}</Txt>
                <Txt font="serif" size={21}>{formatMoney(line.amount)}</Txt>
              </View>
              <View style={styles.lineNote}>
                <Txt size={12} color={line.budget ? color.goldInk : color.inkMuted} style={{ flexShrink: 1 }}>
                  {line.budget ? `Cuenta para ${line.budget.name ?? "Presupuesto"}` : "Sin presupuesto ni objetivo"}
                </Txt>
                <Txt size={12} color={done ? color.petrol : color.danger}>{done ? "Completado" : "Pendiente"}</Txt>
              </View>
              {done || kind === "transfer" ? null : (
                <Button
                  kind="secondary"
                  icon="Check"
                  label={kind === "income" ? "Marcar como cobrado" : "Marcar como pagado"}
                  disabled={settle.pending}
                  onPress={() => settle.run({ movement_id: movement.id, line_id: line.id })}
                  style={styles.settle}
                />
              )}
            </View>
          );
        })}
      </View>

      <SectionTitle>Tu saldo, antes y después</SectionTitle>
      {balanceEffects(movement).map((effect) => (
        <View key={effect.account.id} style={{ paddingBottom: 18 }}>
          <View style={styles.lineTop}>
            <Arch color={effect.account.color} />
            <Txt size={14} font="medium" style={{ flex: 1 }}>{effect.account.name}</Txt>
            <Txt size={14} color={effect.change > 0 ? color.petrol : effect.change < 0 ? color.danger : color.inkMuted}>{effect.changeText}</Txt>
          </View>
          <Level label="Antes" width={effect.beforeWidth} fill={color.stoneStrong} value={formatMoney(effect.before)} />
          <Level label="Después" width={effect.afterWidth} fill={effect.account.color ?? color.stoneStrong} value={formatMoney(effect.after)} strong />
          {effect.waiting ? <Txt size={12} color={color.danger} style={{ marginTop: 8 }}>{effect.waiting}</Txt> : null}
        </View>
      ))}

      {kind === "transfer" ? null : (
        <PickRow
          label="Categoría"
          value={category?.name ?? "Sin categoría"}
          arch={category ? category.color : undefined}
          onPress={() =>
            openSheet(
              <CategoryPicker
                title="Cambiar categoría"
                kind={kind}
                value={movement.category_id}
                none="Sin categoría"
                onPick={(id) => categorize.run({ movement_id: movement.id, category_id: id ?? "" })}
              />,
            )
          }
        />
      )}
      <Facts
        items={[
          ...(kind === "transfer" ? ([["Categoría", "No lleva"]] as const) : []),
          ["Recurrente", movement.source?.name ?? "No"],
          ["Estado", stateLabel(movement.state)],
        ]}
      />
      {kind === "transfer" ? null : (
        <Txt size={12} color={color.inkMuted} style={{ marginTop: 10 }}>
          La categoría solo sirve para filtrar. No cambia presupuestos ni objetivos.
        </Txt>
      )}
      <View style={{ marginTop: 16, gap: 10 }}>
        {movement.effects.map(({ account }) => (
          <Button
            key={account.id}
            kind="secondary"
            label={`Ver solo ${account.name}`}
            onPress={() => openMovements({ period: movementFilters.get().period, accounts: [account.id] })}
          />
        ))}
      </View>
    </Sheet>
  );
}

/** Who gives the money, or who gets it. */
const Ends = ({ items }: { items: readonly Endpoint[] }) => (
  <View style={styles.box}>
    {items.map((item) => (
      <View key={item.key} style={styles.end} accessible>
        {item.color === undefined ? null : <Arch color={item.color} width={16} height={21} />}
        <View style={{ flex: 1 }}>
          <Txt font="medium">{item.name}</Txt>
          <Txt size={12} color={color.inkMuted}>{item.sub}</Txt>
        </View>
      </View>
    ))}
  </View>
);

const Level = ({ label, width, fill, value, strong }: { label: string; width: number; fill: string; value: string; strong?: boolean }) => (
  <View style={styles.level} accessible>
    <Txt size={12} color={color.inkMuted} style={{ width: 52 }}>{label}</Txt>
    <View style={styles.track}><View style={{ height: 8, width: `${width}%`, backgroundColor: fill }} /></View>
    <Txt size={12} color={strong ? color.ink : color.inkMuted} style={{ minWidth: 78, textAlign: "right" }}>{value}</Txt>
  </View>
);

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderColor: color.cardLine, backgroundColor: color.surface },
  end: { minHeight: 56, paddingHorizontal: 14, paddingVertical: 9, flexDirection: "row", alignItems: "center", gap: 12 },
  thread: { height: 38, width: 1, marginLeft: 21, zIndex: 1, backgroundColor: color.goldDeep },
  node: {
    position: "absolute",
    left: -4,
    bottom: -4,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: color.gold,
    boxShadow: "0 0 10px rgba(221,191,138,0.8)",
  },
  line: { paddingHorizontal: 14, paddingVertical: 12 },
  divided: { borderTopWidth: 1, borderTopColor: color.stoneLine },
  lineTop: { flexDirection: "row", alignItems: "center", gap: 10 },
  lineNote: { marginTop: 4, paddingLeft: 22, flexDirection: "row", justifyContent: "space-between", gap: 12 },
  settle: { marginTop: 10, marginLeft: 22, alignSelf: "flex-start" },
  level: { marginTop: 6, flexDirection: "row", alignItems: "center", gap: 10 },
  track: { flex: 1, height: 8, backgroundColor: color.stoneLine },
});
