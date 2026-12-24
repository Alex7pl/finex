import type { UpdatedAccount } from "@finex/shared/accounts/accounts.schema.js";
import type { BudgetDto } from "@finex/shared/budgets/budgets.schema.js";
import type { SourceDto } from "@finex/shared/ledger/ledger.schema.js";
import {
  addPart,
  fitPlan,
  freshDraft,
  planColors,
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
import { PlusIcon, XIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link, useFetcher, useSubmit } from "react-router";
import { LevelOrb } from "@/components/art/Paint.js";
import type { ActionData } from "@/libs/action-data.js";
import { AccountMark } from "../../accounts/components/AccountMark.js";
import { DashboardDialog } from "../../dashboard/components/DashboardDialog.js";
import { PlannerFlow } from "./PlannerFlow.js";
import { useSourceFetcher } from "./SourcesDialogs.js";

const add =
  "flex min-h-11 items-center gap-1.5 whitespace-nowrap text-[13px] font-medium text-petrol underline-offset-4 hover:underline";
const small = "action-secondary min-h-10 rounded-control px-3.5 text-[13px] font-medium disabled:opacity-50";
const zone = "flex flex-wrap items-end justify-between gap-x-6 gap-y-2 px-4 pb-3.5 pt-6 sm:px-6";
const dashed = "border border-dashed border-gold-deep text-gold-ink";

/* Un importe o un porcentaje: se aplica al escribir, y al salir enseña lo que ha quedado. */
function NumberField({
  label,
  value,
  unit,
  disabled,
  className,
  onValue,
  onLeave,
}: {
  label: string;
  value: string;
  unit: string;
  disabled?: boolean;
  className: string;
  onValue: (value: number) => void;
  onLeave?: () => void;
}) {
  const [text, setText] = useState<string | null>(null);
  return (
    <label className="field flex items-center gap-1 px-2 text-ink-muted has-disabled:border-transparent has-disabled:bg-transparent">
      <input
        inputMode="decimal"
        autoComplete="off"
        aria-label={label}
        disabled={disabled}
        value={text ?? value}
        onChange={(event) => {
          setText(event.target.value);
          const number = planNumber(event.target.value);
          if (number !== null) onValue(number);
        }}
        onBlur={() => {
          setText(null);
          onLeave?.();
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
        className={`min-w-0 bg-transparent text-right tabular-nums text-ink outline-none ${className}`}
      />
      {unit}
    </label>
  );
}

const Tag = ({ done, children }: { done: boolean; children: ReactNode }) => (
  <span
    className={`px-1.5 py-0.5 font-mono text-[10px] font-normal uppercase tracking-[0.08em] ${done ? "border border-petrol text-petrol" : dashed}`}
  >
    {children}
  </span>
);

function PartRow({
  row,
  mark,
  sub,
  tag,
  inside = 0,
  amount,
  thread,
  onChange,
  onRemove,
  onLeave,
}: {
  row: PlanRow;
  mark: ReactNode;
  sub?: string;
  tag?: ReactNode;
  /** Qué parte es ya de sus objetivos, 0–100. */
  inside?: number;
  /** Lo que llega este mes, para pasar de porcentaje a dinero. */
  amount: number;
  thread?: boolean;
  onChange: (value: number) => void;
  onRemove: () => void;
  onLeave: () => void;
}) {
  return (
    <div
      data-thread={thread ? row.key : undefined}
      className="grid grid-cols-[44px_minmax(0,1fr)] items-center gap-x-3 gap-y-1 py-2.5 pl-4 pr-3 sm:grid-cols-[44px_minmax(0,1fr)_auto] sm:pl-6 sm:pr-5"
    >
      {mark}
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold [overflow-wrap:anywhere]">
          {row.name}
          {tag}
        </p>
        {sub ? <p className="text-xs text-ink-muted">{sub}</p> : null}
      </div>
      <div className="col-span-full flex items-center gap-1.5 text-sm sm:col-span-1">
        <NumberField
          label={`Porcentaje de ${row.name}`}
          value={row.share}
          unit="%"
          disabled={row.locked}
          onValue={(value) => onChange((value / 100) * amount)}
          onLeave={onLeave}
          className="w-10 flex-1 font-semibold"
        />
        <NumberField
          label={`Importe de ${row.name}`}
          value={row.euros}
          unit="€"
          disabled={row.locked}
          onValue={(value) => onChange(value * 100)}
          onLeave={onLeave}
          className="w-16 flex-1"
        />
        {row.locked ? null : (
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Quitar ${row.name}`}
            className="grid size-11 shrink-0 place-items-center text-ink-muted transition-colors duration-500 hover:text-terracotta-deep focus-visible:outline-2 focus-visible:outline-gold-deep sm:w-8"
          >
            <XIcon size={14} aria-hidden="true" />
          </button>
        )}
      </div>
      <div className="col-span-full flex flex-col gap-x-3.5 sm:col-start-2 xl:flex-row xl:items-center">
        {row.locked ? null : (
          <input
            type="range"
            min={0}
            max={row.scale}
            step={row.step}
            value={row.value}
            aria-label={`Parte de ${row.name}`}
            aria-valuetext={`${row.share} %, ${row.euros} €`}
            onChange={(event) => onChange(Number(event.target.value))}
            onBlur={onLeave}
            className="plan-range"
            style={{ "--c": row.color, "--w": `${(row.value / row.scale) * 100}%`, "--i": `${inside}%` } as CSSProperties}
          />
        )}
        <p
          aria-live={row.alert ? "polite" : undefined}
          className={`min-w-44 text-xs tabular-nums xl:text-right ${row.alert ? "font-medium text-terracotta-deep" : "text-ink-muted"}`}
        >
          {row.note}
        </p>
      </div>
    </div>
  );
}

const GoalOrb = ({ fill, after, tone = "gold", size = 38 }: { fill: number; after: number; tone?: "gold" | "ember"; size?: number }) => (
  <span aria-hidden="true">
    <LevelOrb percent={fill} paceLevel={after} tone={tone} size={size} label="" />
  </span>
);

function Limit({ name, limit }: { name: string; limit: PlannerView["move"] }) {
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 bg-[#fffdf9] px-3 py-2.5 sm:px-6 sm:py-3.5 ${limit.over ? "text-terracotta-deep" : ""}`}>
      <p className="flex flex-wrap items-baseline gap-x-2.5 text-[13px]">
        <b className="font-semibold">{name}</b>
        <span className="hidden tabular-nums text-ink-muted sm:inline">{limit.text}</span>
        <strong className="ml-auto font-serif text-2xl font-medium leading-none tabular-nums sm:text-[32px]">{limit.share}</strong>
      </p>
      <Segments segments={limit.segments} className="h-3" />
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-ink-muted sm:text-xs">
        {limit.legend.map((entry) => (
          <li key={entry.text} className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2" style={{ background: entry.color }} />
            {entry.text}
          </li>
        ))}
      </ul>
    </div>
  );
}

export const Segments = ({ segments, className }: { segments: PlannerView["move"]["segments"]; className: string }) => (
  <span aria-hidden="true" className={`flex gap-0.5 ${className}`}>
    {segments.map((segment, index) => (
      <span key={index} style={{ flex: `${segment.share} 1 0`, background: segment.color }} />
    ))}
  </span>
);

/* El reparto de un ingreso. Se guarda solo, un momento después de cada cambio. */
export function IncomePlanner({
  item,
  accounts,
  budgets,
  month,
}: {
  item: SourceDto;
  accounts: readonly UpdatedAccount[];
  budgets: readonly BudgetDto[];
  month: string;
}) {
  const [edited, setDraft] = useState(() => planDraft(item));
  const [dirty, setDirty] = useState(false);
  const [stop, setStop] = useState<PlanStop | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const saver = useFetcher<ActionData>();
  const { fetcher, pending } = useSourceFetcher();
  const submit = useSubmit();
  const draft = freshDraft(edited, item);
  const context = { item, accounts, budgets, month };
  const view = plannerView(context, draft, stop);

  const saving = saver.state !== "idle";
  const unsaved = dirty ? { intent: "save-plan", ...planFields(draft, item) } : null;
  const latest = useRef(unsaved);
  useEffect(() => {
    latest.current = unsaved;
  });
  useEffect(() => {
    // De uno en uno: el siguiente espera a que termine el anterior y lleva el último estado.
    if (!dirty || saving) return;
    const timer = setTimeout(() => {
      setDirty(false);
      void saver.submit(latest.current, { method: "post", action: "/incomes" });
    }, 600);
    return () => clearTimeout(timer);
  }, [dirty, saving, edited]);
  // Al irse a otro ingreso o a otra página, lo que faltaba por guardar se guarda.
  useEffect(
    () => () => {
      if (latest.current) void submit(latest.current, { method: "post", action: "/incomes", navigate: false });
    },
    [],
  );

  const change = (next: PlanDraft, reason: PlanStop | null = null) => {
    setDraft(next);
    setStop(reason);
    setDirty(true);
  };
  const run = (intent: "create-plan" | "undo-plan") => {
    // Crear guarda lo que hay en pantalla en el mismo paso.
    setDraft(draft);
    setDirty(false);
    void fetcher.submit({ intent, ...planFields(draft, item) }, { method: "post", action: "/incomes" });
  };
  const busy = pending || saving;
  const failed = !dirty && !saving && saver.data && !saver.data.ok ? saver.data.message : null;
  const part = (row: PlanRow) => ({
    row,
    amount: view.amount,
    onChange: (value: number) => {
      const next = setPart(draft, item, row.key, value);
      change(next.draft, next.stop);
    },
    onRemove: () => change(removePart(draft, item, row.key)),
    onLeave: () => setStop(null),
  });

  if (!item.is_active)
    return (
      <p className="border border-[#d3c8b3] bg-ivory-soft p-6 text-sm text-ink-muted">
        Este ingreso está en pausa, así que este mes no hay nada que repartir. Al reanudarlo recuperas su
        reparto tal y como estaba.
      </p>
    );

  const hanging = (box: PlannerView["stay"] | PlannerView["transfers"][number], action?: ReactNode) => (
    <div className={`ml-9 border-l pb-1 sm:ml-[46px] ${box.goals.length ? "border-gold-deep" : "border-stone-strong"}`}>
      {box.goals.map((row) => (
        <PartRow key={row.key} {...part(row)} mark={<GoalOrb fill={row.fill} after={row.after} />} />
      ))}
      <div className="flex flex-wrap items-center justify-between gap-x-3 pl-4 pr-3 text-xs text-ink-muted sm:pl-6 sm:pr-5">
        <span className="tabular-nums">{box.free}</span>
        <span className="flex items-center gap-3">
          {"row" in box && box.row.locked ? null : (
            <button type="button" className={add} onClick={() => setTarget(`g:${box.account}`)} aria-label={`Añadir un objetivo en ${box.name}`}>
              <PlusIcon size={14} aria-hidden="true" />
              Objetivo
            </button>
          )}
          {action}
        </span>
      </div>
    </div>
  );
  const { arrival, footer, stay } = view;

  return (
    <section aria-labelledby="planner-title" className="border border-[#d3c8b3] bg-ivory-soft">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 px-4 py-5 sm:px-6">
        <div>
          <h3 id="planner-title" className="font-serif text-[30px] leading-tight">{view.title}</h3>
          <p role="status" className="text-xs text-ink-muted">
            {dirty || saving ? "Guardando…" : saver.data?.ok ? "Guardado" : "Se repite cada mes. Los cambios se guardan solos."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3.5">
          <div className="sm:text-right">
            <p className="text-sm font-semibold">{arrival.label}</p>
            <p className="text-xs text-ink-muted">
              {arrival.note}
              {arrival.usual ? (
                <button
                  type="button"
                  onClick={() => change({ ...draft, amount: item.amount! })}
                  className="ml-1.5 text-petrol underline underline-offset-4"
                >
                  volver
                </button>
              ) : null}
            </p>
          </div>
          <NumberField
            label={arrival.label}
            value={arrival.euros}
            unit="€"
            disabled={!arrival.editable}
            onValue={(value) => {
              // Un mes sin nada no se reparte: mientras el campo está vacío sigue valiendo lo anterior.
              if (value > 0) change({ ...draft, amount: value.toFixed(2) });
            }}
            className="h-[50px] w-28 font-serif text-[27px] font-medium"
          />
        </div>
      </div>

      <div className="sticky top-0 z-10 grid grid-cols-2 gap-px border-y border-[#d3c8b3] bg-[#d3c8b3]">
        <Limit name="Mueves" limit={view.move} />
        <Limit name="Asignas" limit={view.assign} />
      </div>
      {view.warning ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d3c8b3] bg-[#f6e6dc] px-4 py-3.5 text-sm text-terracotta-deep sm:px-6">
          <span>
            <b className="font-semibold">Este mes no llega para todo.</b> {view.warning}
          </span>
          <button type="button" className={small} onClick={() => change(fitPlan(draft, item))}>
            Reducir todo en proporción
          </button>
        </div>
      ) : null}
      {failed ? (
        <p role="alert" className="border-b border-[#d3c8b3] bg-[#f6e6dc] px-4 py-3.5 text-sm text-terracotta-deep sm:px-6">{failed}</p>
      ) : null}

      <div className={zone}>
        <div>
          <h4 className="text-[17px] font-semibold">Movimientos</h4>
          <p className="max-w-[64ch] text-[13px] text-ink-muted">
            El dinero de verdad: lo que se queda donde llega y lo que pasa a otras cuentas. De cada parte cuelgan
            los objetivos a los que cuenta.
          </p>
        </div>
        <button type="button" className={add} onClick={() => setTarget("t")}>
          <PlusIcon size={14} aria-hidden="true" />
          Añadir transferencia
        </button>
      </div>
      <PlannerFlow
        total={view.amount}
        orb={{ percent: 100, tone: "gold" }}
        title={`${arrival.euros} €`}
        note={arrival.settled ? "ya cobrado" : "por cobrar"}
        threads={[
          { key: "stay", value: stay.value, color: stay.color, look: stay.status === "Pendiente" ? "waiting" : stay.status ? "done" : undefined },
          ...view.transfers.map(({ row, movement }) => ({
            key: row.key, value: row.value, color: row.color,
            look: movement ? (movement.done ? ("done" as const) : ("waiting" as const)) : undefined,
          })),
        ]}
      >
        <div className="border-b border-stone-line">
          <div data-thread="stay" className="grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-x-3 py-3.5 pl-4 pr-3 sm:pl-6 sm:pr-5">
            <span className="grid place-items-center"><AccountMark color={stay.color} size="lg" /></span>
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold">
                Se queda en {stay.name}
                {stay.status ? <Tag done={stay.status === "Cobrado"}>{stay.status}</Tag> : null}
              </p>
              <p className="text-xs text-ink-muted">{stay.note}</p>
            </div>
            <p className="whitespace-nowrap text-right text-[13px] tabular-nums text-ink-muted">
              {stay.share}
              <strong className="block font-serif text-[27px] font-medium leading-none text-ink">{stay.amount}</strong>
            </p>
          </div>
          {hanging(stay)}
        </div>
        {view.transfers.map((transfer) => (
          <div key={transfer.row.key} className="border-b border-stone-line">
            <PartRow
              {...part(transfer.row)}
              thread
              inside={transfer.inside}
              mark={<span className="grid place-items-center"><AccountMark color={transfer.color} size="lg" /></span>}
              sub={`Transferencia desde ${stay.name}`}
              tag={transfer.movement ? <Tag done={transfer.movement.done}>{transfer.movement.done ? "Hecho" : "Pendiente"}</Tag> : null}
            />
            {hanging(
              transfer,
              transfer.movement && !transfer.movement.done ? (
                <button
                  type="button"
                  disabled={busy || dirty}
                  className={small}
                  onClick={() =>
                    void fetcher.submit(
                      { intent: "settle", movement_id: transfer.movement!.id },
                      { method: "post", action: "/movements" },
                    )
                  }
                >
                  Marcar hecho
                </button>
              ) : null,
            )}
          </div>
        ))}
      </PlannerFlow>
      <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-[18px] sm:px-6">
        <div className="min-w-0">
          <p className="text-sm font-semibold">{footer.title}</p>
          <p className="text-xs text-ink-muted">{footer.note}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {footer.created ? (
            <Link
              to={`/movements?q=${encodeURIComponent(item.name)}`}
              className={`${small} flex items-center`}
            >
              Ver en Movimientos
            </Link>
          ) : null}
          {footer.undo ? (
            <button type="button" disabled={busy} className={small} onClick={() => run("undo-plan")}>
              Eliminar los pendientes
            </button>
          ) : null}
          {footer.action ? (
            <button
              type="button"
              disabled={busy || view.over}
              onClick={() => run("create-plan")}
              className="action-primary min-h-11 rounded-control px-[18px] text-sm font-semibold disabled:opacity-50"
            >
              {footer.action}
            </button>
          ) : null}
        </div>
      </div>

      <div className={`${zone} border-t border-[#d3c8b3]`}>
        <div>
          <h4 className="text-[17px] font-semibold">Objetivos y presupuestos</h4>
          <p className="max-w-[64ch] text-[13px] text-ink-muted">
            Para qué es ese mismo dinero. Los objetivos vienen de tus movimientos y los presupuestos se gastan con
            tus gastos, sin crear movimientos.
          </p>
        </div>
        <button type="button" className={add} onClick={() => setTarget("b")}>
          <PlusIcon size={14} aria-hidden="true" />
          Añadir presupuesto
        </button>
      </div>
      <PlannerFlow
        total={view.amount}
        orb={{ percent: (view.planned / view.amount) * 100, tone: "ember", gold: (view.goalsTotal / view.amount) * 100 }}
        title={view.assign.share}
        note="asignado"
        threads={[
          ...view.goals.map(({ key, value }) => ({ key, value, color: planColors.goal })),
          ...view.budgets.map(({ key, value, color }) => ({ key, value, color })),
          { key: "rest", value: view.rest.value, color: "#c9bda6", look: "rest" as const },
        ]}
      >
        {view.goals.length ? (
          <div className="border-b border-stone-line pb-1.5">
            <p className="flex justify-between gap-3 px-4 pt-3 text-xs font-semibold sm:px-6">
              Objetivos
              <span className="font-normal text-ink-muted">Se ajustan arriba, en su movimiento</span>
            </p>
            <ul>
              {view.goals.map((goal) => (
                <li key={goal.key} data-thread={goal.key} className="flex flex-wrap items-center gap-x-3 px-4 py-2 text-[13px] sm:px-6">
                  <span aria-hidden="true" className="size-2 bg-gold-deep" />
                  <span className="font-medium [overflow-wrap:anywhere]">{goal.name}</span>
                  <span className="text-xs text-ink-muted">en {goal.account}</span>
                  <span className="ml-auto tabular-nums">{goal.text}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {view.budgets.length ? <p className="px-4 pt-3 text-xs font-semibold sm:px-6">Presupuestos</p> : null}
        {view.budgets.map((row) => (
          <div key={row.key} className="border-b border-stone-line">
            <PartRow {...part(row)} thread mark={<GoalOrb fill={row.fill} after={row.after} tone="ember" size={44} />} />
          </div>
        ))}
        <div data-thread="rest" className="flex items-center justify-between gap-4 px-4 py-[18px] sm:px-6">
          <div>
            <p className="text-sm font-semibold">Sin asignar</p>
            <p className="text-xs text-ink-muted">Ni para un objetivo ni para un presupuesto</p>
          </div>
          <strong className="whitespace-nowrap font-serif text-[27px] font-medium leading-none tabular-nums">{view.rest.text}</strong>
        </div>
      </PlannerFlow>
      {target ? (
        <AddDialog
          {...planOptions(context, draft, target)}
          onClose={() => setTarget(null)}
          onPick={(option) => {
            change(addPart(draft, item, target, option));
            setTarget(null);
          }}
        />
      ) : null}
    </section>
  );
}

function AddDialog({
  title,
  hint,
  empty,
  options,
  onClose,
  onPick,
}: ReturnType<typeof planOptions> & {
  onClose: () => void;
  onPick: (option: ReturnType<typeof planOptions>["options"][number]) => void;
}) {
  return (
    <DashboardDialog title={title} onClose={onClose}>
      <p className="mb-4 text-sm text-ink-muted">{hint}</p>
      {options.length ? (
        <ul>
          {options.map((option) => (
            <li key={option.id} className="border-t border-stone-line">
              <button
                type="button"
                onClick={() => onPick(option)}
                className="grid w-full grid-cols-[44px_minmax(0,1fr)] items-center gap-3.5 px-2 py-3 text-left transition-colors duration-500 hover:bg-parchment focus-visible:outline-2 focus-visible:outline-gold-deep"
              >
                {option.color ? (
                  <span className="grid place-items-center"><AccountMark color={option.color} size="lg" /></span>
                ) : (
                  <GoalOrb fill={option.fill} after={option.fill} tone={option.fill === 100 && title.endsWith("presupuesto") ? "ember" : "gold"} size={44} />
                )}
                <span className="min-w-0">
                  <span className="block text-sm font-semibold [overflow-wrap:anywhere]">{option.name}</span>
                  <span className="text-xs text-ink-muted">{option.info}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm">{empty}</p>
      )}
    </DashboardDialog>
  );
}
