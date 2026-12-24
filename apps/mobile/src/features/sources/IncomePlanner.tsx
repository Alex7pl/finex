import type { UpdatedAccount } from "@finex/shared/accounts/accounts.schema.js";
import type { BudgetDto } from "@finex/shared/budgets/budgets.schema.js";
import type { SourceDto } from "@finex/shared/ledger/ledger.schema.js";
import { movementsCommands } from "@finex/shared/movements/movements.commands.js";
import {
  addPart,
  fitPlan,
  freshDraft,
  planDraft,
  planFields,
  plannerView,
  planNumber,
  planOptions,
  removePart,
  setPart,
  type PlanDraft,
  type PlannerView,
  type PlanRow,
  type PlanStop,
} from "@finex/shared/sources/planner.metrics.js";
import { plannerCommands } from "@finex/shared/sources/sources.commands.js";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { useAction } from "@/data/query";
import { openMovements } from "@/features/movements/filters";
import { AmountField } from "@/ui/AmountField";
import { Arch } from "@/ui/Arch";
import { Button } from "@/ui/Button";
import { Door, OptionRow, SectionTitle } from "@/ui/List";
import { Note } from "@/ui/Notice";
import { Orb } from "@/ui/Orb";
import { openSheet, Sheet, useSheet } from "@/ui/sheets";
import { Slider } from "@/ui/Slider";
import { SplitBar, SplitLegend } from "@/ui/SplitBar";
import { Tap } from "@/ui/Tap";
import { color, target } from "@/ui/theme";
import { Txt } from "@/ui/Txt";

interface IncomePlannerProps {
  item: SourceDto;
  accounts: readonly UpdatedAccount[];
  budgets: readonly BudgetDto[];
  /** Current month, `YYYY-MM`. */
  month: string;
}

/** How an income is shared out. It saves itself a moment after each change. */
export function IncomePlanner({ item, accounts, budgets, month }: IncomePlannerProps) {
  const [edited, setDraft] = useState(() => planDraft(item));
  const [dirty, setDirty] = useState(false);
  const [stop, setStop] = useState<PlanStop | null>(null);
  const save = useAction(plannerCommands["save-plan"]);
  const create = useAction(plannerCommands["create-plan"]);
  const undo = useAction(plannerCommands["undo-plan"]);
  const settle = useAction(movementsCommands.settle);
  const draft = freshDraft(edited, item);
  const context = { item, accounts, budgets, month };
  const view = plannerView(context, draft, stop);

  const latest = useRef<ReturnType<typeof planFields> | null>(null);
  latest.current = dirty ? planFields(draft, item) : null;
  const send = useRef(save.run);
  send.current = save.run;
  useEffect(() => {
    // One at a time: the next one waits for the previous one and takes the last state.
    if (!dirty || save.pending) return;
    const timer = setTimeout(() => {
      if (latest.current) send.current(latest.current);
      setDirty(false);
    }, 600);
    return () => clearTimeout(timer);
  }, [dirty, save.pending, edited]);
  // Leaving the page saves what was still waiting.
  useEffect(() => () => { if (latest.current) send.current(latest.current); }, []);

  const change = (next: PlanDraft, reason: PlanStop | null = null) => {
    setDraft(next);
    setStop(reason);
    setDirty(true);
  };
  const set = (key: string, value: number) => {
    const next = setPart(draft, item, key, value);
    change(next.draft, next.stop);
  };
  const add = (target: string) => () =>
    openSheet(<AddPartSheet {...planOptions(context, draft, target)} onPick={(option) => change(addPart(draft, item, target, option))} />);

  if (!item.is_active)
    return <Note>Este ingreso está en pausa, así que este mes no hay nada que repartir. Al reanudarlo recuperas su reparto tal y como estaba.</Note>;

  const row = (part: PlanRow, mark: ReactNode, inside?: number) => (
    <PartRow
      key={part.key}
      part={part}
      mark={mark}
      inside={inside}
      onChange={(value) => set(part.key, value)}
      onEdit={() =>
        openSheet(
          <AmountSheet
            title={part.name}
            value={part.euros}
            onSave={(value) => set(part.key, value)}
            onRemove={() => change(removePart(draft, item, part.key))}
          />,
        )
      }
    />
  );
  const hanging = (box: PlannerView["stay"] | PlannerView["transfers"][number], locked: boolean) => (
    <View style={[styles.hang, { borderLeftColor: box.goals.length ? color.goldDeep : color.stoneStrong }]}>
      {box.goals.map((goal) => row(goal, <Orb size={30} fill={goal.fill} pace={goal.after} />))}
      <View style={styles.free}>
        <Txt size={12} color={color.inkMuted}>{box.free}</Txt>
        {locked ? null : <Add label="Objetivo" hint={`Añadir un objetivo en ${box.name}`} onPress={add(`g:${box.account}`)} />}
      </View>
    </View>
  );
  const { arrival, footer, stay } = view;
  const busy = create.pending || undo.pending || save.pending;
  const run = (action: typeof create) => {
    // Creating saves what is on screen in the same step.
    setDraft(draft);
    setDirty(false);
    action.run(planFields(draft, item));
  };

  return (
    <>
      <SectionTitle aside={dirty || save.pending ? "Guardando…" : undefined}>{view.title}</SectionTitle>
      <View style={styles.box}>
        <Tap
          disabled={!arrival.editable}
          onPress={() =>
            openSheet(
              <AmountSheet
                title={arrival.label}
                value={arrival.euros}
                note="Solo cambia este mes. Lo habitual se cambia al editar el ingreso."
                onSave={(cents) => { if (cents > 0) change({ ...draft, amount: (cents / 100).toFixed(2) }); }}
              />,
            )
          }
          accessibilityLabel={`${arrival.label}: ${arrival.euros} €. ${arrival.note}`}
          accessibilityHint={arrival.editable ? "Cambia lo que llega este mes" : undefined}
          style={styles.arrival}
        >
          <View style={{ flex: 1 }}>
            <Txt font="semibold">{arrival.label}</Txt>
            <Txt size={12} color={color.inkMuted}>{arrival.note}</Txt>
          </View>
          <Txt font="serifMedium" size={30} color={arrival.editable ? color.petrol : color.ink}>{`${arrival.euros} €`}</Txt>
        </Tap>
        {arrival.usual ? (
          <View style={styles.usual}>
            <Door label={`Volver a ${arrival.usual}`} onPress={() => change({ ...draft, amount: item.amount! })} />
          </View>
        ) : null}
        <Limit name="Mueves" limit={view.move} />
        <Limit name="Asignas" limit={view.assign} />
        {view.warning ? (
          <View style={styles.warning} accessibilityLiveRegion="polite">
            <Txt size={14} color={color.danger}>
              <Txt size={14} font="semibold" color={color.danger}>Este mes no llega para todo. </Txt>
              {view.warning}
            </Txt>
            <Button kind="secondary" label="Reducir todo en proporción" onPress={() => change(fitPlan(draft, item))} style={{ marginTop: 10, alignSelf: "flex-start" }} />
          </View>
        ) : null}
      </View>

      <SectionTitle>Movimientos</SectionTitle>
      <Txt size={13} color={color.inkMuted} style={styles.intro}>
        El dinero de verdad: lo que se queda donde llega y lo que pasa a otras cuentas. De cada parte cuelgan los objetivos a los que cuenta.
      </Txt>
      <View style={styles.box}>
        <View>
          <View style={styles.stay} accessible>
            <View style={styles.mark}><Arch color={stay.color} width={20} height={26} /></View>
            <View style={{ flex: 1 }}>
              <Txt font="semibold">{`Se queda en ${stay.name}`}</Txt>
              <Txt size={12} color={stay.status === "Pendiente" ? color.danger : color.inkMuted}>
                {stay.status ? `${stay.status} · ${stay.share}` : stay.share}
              </Txt>
            </View>
            <Txt font="serifMedium" size={25}>{stay.amount}</Txt>
          </View>
          <Txt size={12} color={color.inkMuted} style={{ paddingLeft: 58, paddingRight: 14, paddingBottom: 6 }}>{stay.note}</Txt>
          {hanging(stay, false)}
        </View>
        {view.transfers.map((transfer) => (
          <View key={transfer.row.key} style={styles.divided}>
            {row(transfer.row, <Arch color={transfer.color} width={20} height={26} />, transfer.inside)}
            {transfer.movement ? (
              <View style={styles.movement}>
                <Txt size={12} color={transfer.movement.done ? color.petrol : color.danger}>{transfer.movement.done ? "Hecho" : "Pendiente"}</Txt>
                {transfer.movement.done ? null : (
                  <Button
                    kind="secondary"
                    label="Marcar hecho"
                    accessibilityLabel={`Marcar hecha la transferencia a ${transfer.name}`}
                    disabled={busy || dirty || settle.pending}
                    onPress={() => settle.run({ movement_id: transfer.movement!.id })}
                  />
                )}
              </View>
            ) : null}
            {hanging(transfer, transfer.row.locked)}
          </View>
        ))}
        <View style={[styles.divided, styles.more]}><Add label="Añadir transferencia" onPress={add("t")} /></View>
      </View>
      <Txt font="semibold" style={{ marginTop: 16 }}>{footer.title}</Txt>
      <Txt size={12} color={color.inkMuted} style={{ marginTop: 3 }}>{footer.note}</Txt>
      <View style={{ marginTop: 12, gap: 8 }}>
        {footer.action ? <Button label={footer.action} busy={busy} disabled={view.over} onPress={() => run(create)} /> : null}
        {footer.created ? (
          <Button kind="secondary" label="Ver en Movimientos" onPress={() => openMovements({ q: item.name })} />
        ) : null}
        {footer.undo ? <Button kind="quiet" label="Eliminar los pendientes" busy={busy} onPress={() => run(undo)} /> : null}
      </View>

      <SectionTitle>Objetivos y presupuestos</SectionTitle>
      <Txt size={13} color={color.inkMuted} style={styles.intro}>
        Para qué es ese mismo dinero. Los objetivos vienen de tus movimientos y los presupuestos se gastan con tus gastos, sin crear movimientos.
      </Txt>
      <View style={styles.box}>
        {view.goals.map((goal) => (
          <View key={goal.key} style={styles.goal} accessible>
            <View style={{ width: 8, height: 8, backgroundColor: color.goldDeep }} />
            <View style={{ flex: 1 }}>
              <Txt size={14} font="medium">{goal.name}</Txt>
              <Txt size={12} color={color.inkMuted}>{`en ${goal.account}`}</Txt>
            </View>
            <Txt size={13}>{goal.text}</Txt>
          </View>
        ))}
        {view.budgets.map((budget) => (
          <View key={budget.key} style={styles.divided}>{row(budget, <Orb size={34} tone="ember" fill={budget.fill} />)}</View>
        ))}
        <View style={[styles.divided, styles.more]}><Add label="Añadir presupuesto" onPress={add("b")} /></View>
        <View style={[styles.divided, styles.stay, { paddingLeft: 14 }]} accessible>
          <Txt font="semibold" style={{ flex: 1 }}>Sin asignar</Txt>
          <Txt font="serifMedium" size={25}>{view.rest.text}</Txt>
        </View>
      </View>
    </>
  );
}

const Add = ({ label, hint, onPress }: { label: string; hint?: string; onPress: () => void }) => (
  <Tap onPress={onPress} accessibilityLabel={hint ?? label} style={styles.add}>
    <Txt size={13} font="medium" color={color.petrol}>{`+ ${label}`}</Txt>
  </Tap>
);

/** One of the two limits: what is taken, out of what arrives. */
const Limit = ({ name, limit }: { name: string; limit: PlannerView["move"] }) => (
  <View style={styles.limit} accessible>
    <View style={styles.limitTop}>
      <Txt size={13} font="semibold" color={limit.over ? color.danger : color.ink}>{name}</Txt>
      <Txt size={12} color={color.inkMuted} style={{ flex: 1 }}>{limit.text}</Txt>
      <Txt font="serifMedium" size={25} color={limit.over ? color.danger : color.ink}>{limit.share}</Txt>
    </View>
    <SplitBar segments={limit.segments} />
    <SplitLegend items={limit.legend.map(({ text, color }) => ({ name: text, color }))} />
  </View>
);

interface PartRowProps {
  part: PlanRow;
  mark: ReactNode;
  inside?: number;
  onChange: (value: number) => void;
  onEdit: () => void;
}

/** A share of the income: its figure opens a sheet to write it or take it out, and the line under it changes it by hand. */
const PartRow = ({ part, mark, inside, onChange, onEdit }: PartRowProps) => (
  <View style={styles.part}>
    <Tap
      onPress={onEdit}
      disabled={part.locked}
      accessibilityLabel={`${part.name}: ${part.euros} €, ${part.share} %. ${part.note}`}
      accessibilityHint={part.locked ? undefined : "Escribe el importe o quítalo del reparto"}
      style={styles.partTop}
    >
      <View style={styles.mark}>{mark}</View>
      <Txt font="medium" style={{ flex: 1 }}>{part.name}</Txt>
      <Txt size={13} color={color.inkMuted}>{`${part.share} %`}</Txt>
      <Txt font="semibold" color={part.locked ? color.ink : color.petrol}>{`${part.euros} €`}</Txt>
    </Tap>
    {part.locked ? null : (
      <View style={{ paddingHorizontal: 9 }}>
        <Slider
          label={`Parte de ${part.name}`}
          value={part.value}
          max={part.scale}
          step={part.step}
          color={part.color}
          inside={inside}
          text={`${part.share} %, ${part.euros} €`}
          onChange={onChange}
        />
      </View>
    )}
    <Txt size={12} color={part.alert ? color.danger : color.inkMuted} style={{ paddingBottom: 6 }}>{part.note}</Txt>
  </View>
);

interface AmountSheetProps {
  title: string;
  value: string;
  note?: string;
  /** In cents. */
  onSave: (value: number) => void;
  onRemove?: () => void;
}
function AmountSheet({ title, value, note, onSave, onRemove }: AmountSheetProps) {
  const { close } = useSheet();
  const [text, setText] = useState(value);
  const number = planNumber(text);
  return (
    <Sheet
      title={title}
      footer={
        <>
          <Button grow label="Guardar" disabled={number === null} onPress={() => { onSave(Math.round(number! * 100)); close(); }} />
          {onRemove ? <Button kind="secondary" icon="Trash" accessibilityLabel={`Quitar ${title} del reparto`} onPress={() => { onRemove(); close(); }} /> : null}
        </>
      }
    >
      <AmountField label="Importe de cada mes" value={text} onChange={setText} />
      <Txt size={13} color={color.inkMuted} style={{ marginTop: 10, textAlign: "center" }}>
        {note ?? "Si no cabe, se queda en lo máximo que permite el reparto."}
      </Txt>
    </Sheet>
  );
}

type Options = ReturnType<typeof planOptions>;
function AddPartSheet({ title, hint, empty, options, onPick }: Options & { onPick: (option: Options["options"][number]) => void }) {
  const { close } = useSheet();
  return (
    <Sheet title={title}>
      <Txt size={14} color={color.inkMuted} style={{ marginBottom: 10 }}>{options.length ? hint : empty}</Txt>
      {options.map((option) => (
        <OptionRow
          key={option.id}
          label={option.name}
          sub={option.info}
          mark={option.color ? <Arch color={option.color} width={20} height={26} /> : <Orb size={32} fill={option.fill} />}
          onPress={() => { onPick(option); close(); }}
        />
      ))}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderColor: color.cardLine, backgroundColor: color.surface },
  intro: { marginTop: -6, marginBottom: 12 },
  arrival: { minHeight: 68, paddingHorizontal: 14, paddingVertical: 10, flexDirection: "row", alignItems: "center", gap: 12 },
  usual: { paddingHorizontal: 14, paddingBottom: 14, alignItems: "flex-start" },
  limit: { paddingHorizontal: 14, paddingVertical: 12, borderTopWidth: 1, borderTopColor: color.stoneLine },
  limitTop: { marginBottom: 6, flexDirection: "row", alignItems: "baseline", gap: 10 },
  warning: { padding: 14, borderTopWidth: 1, borderTopColor: color.dangerLine, backgroundColor: color.dangerSoft },
  stay: { minHeight: 56, paddingLeft: 14, paddingRight: 14, paddingTop: 10, flexDirection: "row", alignItems: "center", gap: 10 },
  mark: { width: 34, alignItems: "center" },
  divided: { borderTopWidth: 1, borderTopColor: color.stoneLine },
  hang: { marginLeft: 30, marginBottom: 6, borderLeftWidth: 1 },
  free: { minHeight: target, paddingLeft: 14, paddingRight: 14, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  movement: { paddingLeft: 58, paddingRight: 14, paddingBottom: 6, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  more: { paddingHorizontal: 14 },
  add: { minHeight: target, justifyContent: "center", alignSelf: "flex-start" },
  goal: { minHeight: 48, paddingHorizontal: 14, paddingVertical: 8, flexDirection: "row", alignItems: "center", gap: 12, borderBottomWidth: 1, borderBottomColor: color.stoneLine },
  part: { paddingHorizontal: 14, paddingTop: 4 },
  partTop: { minHeight: target, flexDirection: "row", alignItems: "center", gap: 10 },
});
