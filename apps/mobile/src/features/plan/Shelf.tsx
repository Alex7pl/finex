import type { ShelfStatus } from "@finex/shared/planning/planning.metrics.js";
import { StyleSheet, View } from "react-native";
import { AddArch } from "@/ui/Arch";
import { Orb } from "@/ui/Orb";
import { Segmented } from "@/ui/Segmented";
import { Tap } from "@/ui/Tap";
import { color, gutter } from "@/ui/theme";
import { Txt } from "@/ui/Txt";
import type { PlanLook } from "./look";
import { openPlanItem, planView, type planPages } from "./plan";

interface ShelfProps {
  copy: (typeof planPages)[number];
  /** The ones the filter lets through. */
  items: readonly { id: string; look: PlanLook }[];
  /** How many there are behind each filter. */
  counts: Record<ShelfStatus, number>;
  onAdd: () => void;
}

/** Every item of a section as an orb, and the arch that adds one more. */
export function Shelf({ copy, items, counts, onAdd }: ShelfProps) {
  const { section, status } = planView.use();
  return (
    <>
      {counts.all ? (
        <Segmented
          label="Filtrar por estado"
          options={[
            { value: "all", label: "all" in copy ? copy.all : "Todos", count: counts.all },
            { value: "a", label: copy.filterA, count: counts.a },
            { value: "b", label: copy.filterB, count: counts.b },
          ]}
          value={status}
          onChange={(next: ShelfStatus) => planView.set({ section, status: next })}
          style={styles.filter}
        />
      ) : null}
      {items.length ? null : (
        <Txt size={14} color={color.inkMuted} style={styles.empty}>{counts.all ? copy.emptyFilter : copy.empty}</Txt>
      )}
      <View style={styles.grid}>
        {items.map(({ id, look }) => (
          <Tap key={id} onPress={() => openPlanItem(copy.section, id)} style={styles.card}>
            <Txt size={12} color={look.tint}>{look.status}</Txt>
            <View style={{ marginTop: 12, marginBottom: 14 }}><Orb size={104} {...look.orb} /></View>
            <Txt font="semibold" style={styles.text}>{look.name}</Txt>
            <Txt font="serif" size={28} color={look.bigColor} style={{ marginTop: 4 }}>{look.big}</Txt>
            <Txt size={12} color={color.inkMuted} style={[styles.text, { marginTop: 3 }]}>{look.sub}</Txt>
            <Txt size={12} color={look.tint} style={[styles.text, { marginTop: 6 }]}>{look.line}</Txt>
            {look.pending ? <Txt size={12} color={color.danger} style={[styles.text, { marginTop: 4 }]}>{look.pending}</Txt> : null}
            {look.note ? <Txt size={12} color={color.inkMuted} style={[styles.text, { marginTop: 4 }]}>{look.note}</Txt> : null}
          </Tap>
        ))}
        <Tap onPress={onAdd} style={[styles.card, styles.add, items.length % 2 === 0 && { flexBasis: "100%" }]}>
          <AddArch width={52} height={66} icon={22} />
          <Txt size={14} font="semibold" style={[styles.text, { marginTop: 12 }]}>{copy.add}</Txt>
          <Txt size={12} color={color.inkMuted} style={[styles.text, { marginTop: 2 }]}>{copy.addHint}</Txt>
        </Tap>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  filter: { marginTop: 24, marginHorizontal: gutter },
  empty: { marginTop: 14, marginHorizontal: gutter },
  // The lines between the cards are the background showing through the gaps.
  grid: {
    marginTop: 14,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 1,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: color.cardLine,
    backgroundColor: color.cardLine,
  },
  card: { flexGrow: 1, flexBasis: "45%", paddingHorizontal: 14, paddingTop: 16, paddingBottom: 18, alignItems: "center", backgroundColor: color.surface },
  add: { minHeight: 150, justifyContent: "center", backgroundColor: color.parchment },
  text: { textAlign: "center" },
});
