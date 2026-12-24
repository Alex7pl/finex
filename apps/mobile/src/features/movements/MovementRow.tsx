import { formatMoney } from "@finex/shared/money.js";
import {
  movementRoute,
  movementTitle,
  timeOfDay,
  transactionAmount,
  type Party,
} from "@finex/shared/movements/movements.format.js";
import type { TransactionListItem } from "@finex/shared/transactions/transactions.schema.js";
import { memo, useRef } from "react";
import { StyleSheet, View } from "react-native";
import Swipeable, { type SwipeableMethods } from "react-native-gesture-handler/ReanimatedSwipeable";
import { Arch } from "@/ui/Arch";
import { Icon, type IconName } from "@/ui/Icon";
import { openSheet } from "@/ui/sheets";
import { Tap } from "@/ui/Tap";
import { color, gutter } from "@/ui/theme";
import { Txt } from "@/ui/Txt";
import { DeleteMovementSheet } from "./DeleteMovementSheet";
import { kindLook } from "./kind";
import { MovementDetailSheet } from "./MovementDetailSheet";
import { EditMovementSheet } from "./MovementSheet";

const Parties = ({ items }: { items: readonly Party[] }) => {
  const [first] = items;
  if (!first) return null;
  return (
    <>
      {first.color === undefined ? null : <Arch color={first.color} width={7} height={10} />}
      <Txt size={12} color={color.inkMuted} numberOfLines={1} style={{ flexShrink: 1 }}>
        {items.length > 1 ? `${first.name} y ${items.length - 1} más` : first.name}
      </Txt>
    </>
  );
};

interface MovementRowProps {
  movement: TransactionListItem;
  /** What is behind it, when it is not the page. */
  background?: string;
  /** What a screen reader can do with it besides opening it. */
  actions?: readonly { name: string; label: string; run: () => void }[];
}

/** A movement on the golden thread: what it is, from where to where, how much and the balance after it. */
export function MovementRow({ movement, background = color.canvas, actions = [] }: MovementRowProps) {
  const look = kindLook[movement.kind];
  const route = movementRoute(movement);
  return (
    <Tap
      onPress={() => openSheet(<MovementDetailSheet id={movement.id} />)}
      accessibilityActions={actions.map(({ name, label }) => ({ name, label }))}
      onAccessibilityAction={({ nativeEvent }) => actions.find((action) => action.name === nativeEvent.actionName)?.run()}
      style={[styles.row, { backgroundColor: background }]}
    >
      <View style={styles.thread} />
      <View style={[styles.icon, { backgroundColor: look.background }]}>
        <Icon name={look.icon} size={18} color={look.color} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt font="medium" numberOfLines={1}>{movementTitle(movement)}</Txt>
        <View style={styles.line}>
          <Parties items={route.from} />
          <Txt size={12} color={color.inkMuted} accessibilityLabel="hacia">→</Txt>
          <Parties items={route.to} />
        </View>
        <View style={styles.line}>
          <Txt size={12} color={color.inkMuted}>{timeOfDay(movement.created_at)}</Txt>
          {movement.state === "Completed" ? null : (
            <Txt size={12} color={color.danger} style={styles.tag}>{movement.state === "Pending" ? "Pendiente" : "En parte"}</Txt>
          )}
          {route.note ? <Txt size={12} color={color.goldInk} numberOfLines={1} style={{ flexShrink: 1 }}>{route.note}</Txt> : null}
        </View>
      </View>
      <View style={{ alignItems: "flex-end" }}>
        <Txt font="serif" size={20} color={look.color}>{transactionAmount(movement)}</Txt>
        <Txt size={12} color={color.inkMuted} style={{ marginTop: 3 }}>{formatMoney(movement.balance_after)}</Txt>
      </View>
    </Tap>
  );
}

/** Under the row, where a screen reader would find them on every movement: it has them as actions of the row. */
const unread = { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" } as const;

/** The row whose buttons are in sight: opening another one closes it. */
let opened: SwipeableMethods | null = null;

interface SwipeableMovementProps {
  movement: TransactionListItem;
  onSettle: (fields: { movement_id: string; line_id: string }) => void;
}

/** The same row, with what can be done with it on its sides. */
export const SwipeableMovement = memo(function SwipeableMovement({ movement, onSettle }: SwipeableMovementProps) {
  const swipe = useRef<SwipeableMethods>(null);
  const waiting = movement.splits.filter((line) => line.state === "Pending");
  // Money that arrives at one account is settled at once; otherwise, each pending line in the detail.
  const together = movement.kind !== "expense" && new Set(waiting.map((line) => line.account.id)).size === 1;
  const line = together || waiting.length === 1 ? waiting[0] : undefined;
  const edit = { name: "edit", label: "Editar", run: () => openSheet(<EditMovementSheet id={movement.id} />) };
  const remove = { name: "delete", label: "Eliminar", run: () => openSheet(<DeleteMovementSheet movement={movement} />) };
  const settle = line && {
    name: "settle",
    label: { income: "Cobrado", expense: "Pagado", transfer: "Hecho" }[movement.kind],
    run: () => onSettle({ movement_id: movement.id, line_id: line.id }),
  };
  const side = ({ name, label, run }: typeof edit, icon: IconName, background: string, width: number) => (
    <Tap key={name} onPress={() => { swipe.current?.close(); run(); }} style={[styles.side, { width, backgroundColor: background }]}>
      <Icon name={icon} color={color.ivory} />
      <Txt size={12} color={color.ivory}>{label}</Txt>
    </Tap>
  );
  return (
    <Swipeable
      ref={swipe}
      friction={1.2}
      overshootLeft={false}
      overshootRight={false}
      onSwipeableWillOpen={() => {
        if (opened !== swipe.current) opened?.close();
        opened = swipe.current;
      }}
      renderLeftActions={settle && (() => <View style={styles.sides} {...unread}>{side(settle, "Check", color.petrol, 100)}</View>)}
      renderRightActions={() => (
        <View style={styles.sides} {...unread}>
          {side(edit, "PencilSimple", color.petrolDeep, 76)}
          {side(remove, "Trash", color.danger, 76)}
        </View>
      )}
    >
      <MovementRow movement={movement} actions={settle ? [settle, edit, remove] : [edit, remove]} />
    </Swipeable>
  );
});

const styles = StyleSheet.create({
  row: { minHeight: 76, paddingHorizontal: gutter, paddingVertical: 11, flexDirection: "row", gap: 12 },
  thread: { position: "absolute", left: gutter + 17, top: 0, bottom: 0, width: 1, backgroundColor: "#d7b67c" },
  icon: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  line: { marginTop: 2, flexDirection: "row", alignItems: "center", gap: 5 },
  tag: { paddingHorizontal: 6, backgroundColor: color.dangerSoft },
  sides: { flexDirection: "row" },
  side: { alignItems: "center", justifyContent: "center", gap: 4 },
});
