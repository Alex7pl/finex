import type { UpdatedAccount } from "../accounts/accounts.schema.js";
import { fallbackAccountColor } from "../accounts/accounts.form.js";
import type { BudgetDto } from "../budgets/budgets.schema.js";
import { monthIndex } from "../ledger/debt-schedule.js";
import { planGoals, planTotals, sumOf, type IncomePlan, type PlanPart } from "../ledger/income-plan.js";
import type { SourceDto } from "../ledger/ledger.schema.js";
import { cents, decimal } from "../money.js";
import { eur, monthLabel, percent } from "../planning/planning.metrics.js";
import { monthName } from "./sources.metrics.js";

/* El reparto de un ingreso, tal y como se edita. Hay dos límites y los dos miden lo que llega:
   lo que se mueve a otras cuentas, y la suma de objetivos y presupuestos. Todo en céntimos. */

const c = (value: string | null | undefined) => (value ? Number(cents(value)) : 0);
const m = (value: number) => decimal(BigInt(Math.round(value)));
const pos = (value: number) => Math.max(0, value);
const share = (part: number, whole: number) => (whole ? Math.round((part / whole) * 1000) / 10 : 0);
/** Los importes redondos van sin decimales: aquí hay muchos juntos. */
const short = (value: number) => eur(value).replace(",00", "");
const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export const planColors = { goal: "#b38a4e", budget: "#a9502c", kept: "#c3cdc9", free: "#e6ddcc" };

/** Lo que se está editando: el reparto y lo que llega este mes. */
export interface PlanDraft extends IncomePlan {
  amount: string;
}
/** `t:cuenta`, `g:cuenta:objetivo` o `b:presupuesto`. Los objetivos de lo que se queda llevan la cuenta donde llega. */
export type PlanKey = string;
/** Por qué una parte no puede crecer o bajar más. */
export interface PlanStop {
  key: PlanKey;
  text: string;
}
export interface PlanContext {
  item: SourceDto;
  accounts: readonly UpdatedAccount[];
  budgets: readonly BudgetDto[];
  /** Mes en curso, `YYYY-MM`. */
  month: string;
}

/** Lo que llega este mes. Se puede cambiar mientras no esté registrado, o si lo registró el reparto y sigue pendiente. */
export function planArrival(item: SourceDto) {
  const accrued = c(item.month_accrued_amount);
  return {
    registered: accrued > 0,
    settled: accrued > 0 && c(item.month_settled_amount) === accrued,
    editable: !accrued || item.plan?.month.income?.state === "Pending",
    amount: accrued || c(item.plan?.month.amount ?? item.amount),
  };
}
export function planDraft(item: SourceDto): PlanDraft {
  const { stay = [], transfers = [], budgets = [] } = item.plan ?? {};
  return { stay, transfers, budgets, amount: m(planArrival(item).amount) };
}
/** Si lo que llega ya está registrado, manda lo registrado. */
export function freshDraft(draft: PlanDraft, item: SourceDto): PlanDraft {
  const { editable, amount } = planArrival(item);
  return editable || c(draft.amount) === amount ? draft : { ...draft, amount: m(amount) };
}
/** Lo que se envía para guardarlo: sin importe propio, el mes sigue al habitual aunque este cambie. */
export const planFields = (draft: PlanDraft, item: SourceDto) => ({
  source_id: item.id,
  plan: JSON.stringify({ ...draft, amount: c(draft.amount) === c(item.amount) ? null : draft.amount }),
});
const movementOf = (item: SourceDto, account: string) =>
  item.plan?.month.transfers.find((transfer) => transfer.account_id === account);
/** Una transferencia que ya se ha hecho, del todo o en parte, no se vuelve a planificar. */
const isLocked = (item: SourceDto, account: string) => {
  const movement = movementOf(item, account);
  return movement !== undefined && movement.state !== "Pending";
};

const totalsOf = (draft: PlanDraft) => planTotals(draft, c(draft.amount));
/** Los objetivos de una cuenta y el dinero que tienen para repartirse. */
function box(draft: PlanDraft, item: SourceDto, account: string) {
  if (account === item.account_id) return { amount: totalsOf(draft).kept, goals: draft.stay };
  const transfer = draft.transfers.find((one) => one.account_id === account);
  return { amount: c(transfer?.amount), goals: transfer?.goals ?? [] };
}
const amountOf = (parts: readonly PlanPart[], id: string) => c(parts.find((part) => part.budget_id === id)?.amount);

function bounds(draft: PlanDraft, item: SourceDto, key: PlanKey) {
  const [kind, id, goal] = key.split(":") as [string, string, string];
  const { leftToMove, leftToPlan } = totalsOf(draft);
  const planned = "Tope: ya lo has asignado todo";
  if (kind === "t") {
    const { amount, goals } = box(draft, item, id);
    return {
      value: amount, min: sumOf(goals), max: amount + pos(leftToMove),
      high: sumOf(draft.stay) ? "Tope: lo que se queda ya está en objetivos" : "Tope: no hay más dinero que mover",
      low: `Dentro hay ${short(sumOf(goals))} en objetivos`,
    };
  }
  if (kind === "b") {
    const value = amountOf(draft.budgets, id);
    return { value, min: 0, max: value + pos(leftToPlan), high: planned, low: "" };
  }
  const { amount, goals } = box(draft, item, id);
  const value = amountOf(goals, goal);
  const hole = value + pos(amount - sumOf(goals));
  const room = value + pos(leftToPlan);
  const full = id === item.account_id ? "Tope: no se queda más dinero aquí" : "Tope: la transferencia está llena";
  return { value, min: 0, max: Math.min(hole, room), high: hole <= room ? full : planned, low: "" };
}

const withPart = (parts: readonly PlanPart[], id: string, value: number | null) =>
  value === null
    ? parts.filter((part) => part.budget_id !== id)
    : parts.map((part) => (part.budget_id === id ? { ...part, amount: m(value) } : part));
/** El reparto con una parte en `value`, o sin ella si es nulo. */
function replacePart(draft: PlanDraft, item: SourceDto, key: PlanKey, value: number | null): PlanDraft {
  const [kind, id, goal] = key.split(":") as [string, string, string];
  if (kind === "b") return { ...draft, budgets: withPart(draft.budgets, id, value) };
  if (kind === "g" && id === item.account_id) return { ...draft, stay: withPart(draft.stay, goal, value) };
  if (kind === "t" && value === null)
    return { ...draft, transfers: draft.transfers.filter((transfer) => transfer.account_id !== id) };
  return {
    ...draft,
    transfers: draft.transfers.map((transfer) =>
      transfer.account_id !== id
        ? transfer
        : kind === "t"
          ? { ...transfer, amount: m(value!) }
          : { ...transfer, goals: withPart(transfer.goals, goal, value) },
    ),
  };
}
export const removePart = (draft: PlanDraft, item: SourceDto, key: PlanKey) => replacePart(draft, item, key, null);
/** Cambia una parte sin pasarse de ningún límite; `stop` dice cuál la ha parado. */
export function setPart(draft: PlanDraft, item: SourceDto, key: PlanKey, value: number): { draft: PlanDraft; stop: PlanStop | null } {
  const { min, max, high, low } = bounds(draft, item, key);
  const text = value > max ? high : value < min ? low : "";
  return {
    draft: replacePart(draft, item, key, Math.max(min, Math.min(max, Math.round(value)))),
    stop: text ? { key, text } : null,
  };
}

/** Llega menos de lo repartido: todo baja en la misma proporción, menos lo que ya se ha movido. */
export function fitPlan(draft: PlanDraft, item: SourceDto): PlanDraft {
  const amount = c(draft.amount);
  // Euros enteros y siempre hacia abajo, para que la suma no se pase.
  const down = (value: string, factor: number) => m(Math.floor((c(value) * factor) / 100) * 100);
  const lower = (parts: readonly PlanPart[], factor: number) =>
    parts.map((part) => ({ ...part, amount: down(part.amount, factor) }));
  const locked = draft.transfers.filter((transfer) => isLocked(item, transfer.account_id));
  let next = draft;
  const change = (update: (transfer: PlanDraft["transfers"][number]) => PlanDraft["transfers"][number]) =>
    next.transfers.map((transfer) => (locked.includes(transfer) ? transfer : update(transfer)));
  let totals = totalsOf(next);
  if (totals.leftToPlan < 0) {
    const fixed = locked.reduce((sum, transfer) => sum + sumOf(transfer.goals), 0);
    const factor = pos(amount - fixed) / Math.max(1, totals.planned - fixed);
    next = {
      ...next,
      stay: lower(next.stay, factor),
      budgets: lower(next.budgets, factor),
      transfers: change((transfer) => ({ ...transfer, goals: lower(transfer.goals, factor) })),
    };
    totals = totalsOf(next);
  }
  if (totals.leftToMove < 0) {
    const fixed = sumOf(locked);
    const factor = pos(amount - fixed) / Math.max(1, totals.moved - fixed + sumOf(next.stay));
    next = {
      ...next,
      stay: lower(next.stay, factor),
      transfers: change((transfer) => {
        const amount = down(transfer.amount, factor);
        const inside = sumOf(transfer.goals);
        return { ...transfer, amount, goals: inside > c(amount) ? lower(transfer.goals, c(amount) / inside) : transfer.goals };
      }),
    };
  }
  return next;
}

/** Lo que un presupuesto deja gastar al mes, para compararlo con lo que se le asigna. */
function monthlyLimit({ limit, period }: BudgetDto) {
  return Math.round(c(limit) / ({ monthly: 1, quarterly: 3, yearly: 12 }[period ?? "monthly"]));
}

export type PlanTarget = string;
export interface PlanOption {
  id: string;
  name: string;
  info: string;
  /** Lo que se le asigna al elegirlo, en céntimos. */
  amount: number;
  /** El color de una cuenta; un objetivo o presupuesto lleva su orbe a `fill`. */
  color: string | null;
  fill: number;
}
const nameOf = (list: readonly { id: string; name: string | null }[], id: string, fallback: string) =>
  list.find((one) => one.id === id)?.name ?? fallback;
/** Qué se puede añadir: `t` una transferencia, `b` un presupuesto y `g:cuenta` un objetivo en esa cuenta. */
export function planOptions({ item, accounts, budgets }: PlanContext, draft: PlanDraft, target: PlanTarget) {
  const [kind, account = ""] = target.split(":");
  const { amount, leftToMove, leftToPlan } = totalsOf(draft);
  const some = Math.max(100, Math.round(amount / 1000) * 100);
  const options = (list: PlanOption[]) => list.map((option) => ({ ...option, amount: pos(option.amount) }));
  if (kind === "t") {
    const used = [item.account_id, ...draft.transfers.map((transfer) => transfer.account_id)];
    return {
      title: "Añadir transferencia",
      hint: `Puedes mover ${short(pos(leftToMove))} más.`,
      empty: "Todas tus cuentas están ya en el reparto.",
      options: options(accounts.filter(({ id }) => !used.includes(id)).map(({ id, name, color }) => ({
        id, name, info: `Desde ${nameOf(accounts, item.account_id, "la cuenta donde llega")}`,
        amount: Math.min(leftToMove, some), color: color ?? fallbackAccountColor, fill: 0,
      }))),
    };
  }
  if (kind === "b")
    return {
      title: "Añadir presupuesto",
      hint: `Quedan ${short(pos(leftToPlan))} sin asignar.`,
      empty: "Todos tus presupuestos están ya en el reparto.",
      options: options(budgets
        .filter(({ id, direction }) => direction === "spending" && !draft.budgets.some((part) => part.budget_id === id))
        .map((budget) => ({
          id: budget.id, name: budget.name ?? "Presupuesto", info: `Límite de ${short(monthlyLimit(budget))} al mes`,
          amount: Math.min(leftToPlan, monthlyLimit(budget)), color: null, fill: 100,
        }))),
    };
  const { amount: whole, goals } = box(draft, item, account);
  const hole = pos(whole - sumOf(goals));
  const stays = account === item.account_id;
  // Si no cabe en la transferencia, esta crece lo justo.
  const room = Math.min(leftToPlan, stays ? hole : hole + pos(leftToMove));
  const used = planGoals(draft).map((part) => part.budget_id);
  return {
    title: `Objetivo en ${nameOf(accounts, account, "esta cuenta")}`,
    hint: stays
      ? `Se quedan aquí ${short(hole)} sin objetivo.`
      : `Hueco libre en esta transferencia: ${short(hole)}. Si no cabe, la transferencia crece lo justo.`,
    empty: "Todos tus objetivos están ya en el reparto.",
    options: options(budgets
      .filter(({ id, direction }) => direction === "saving" && !used.includes(id))
      .map((goal) => ({
        id: goal.id, name: goal.name ?? "Objetivo",
        info: c(goal.remaining) ? `Faltan ${short(c(goal.remaining))} de ${short(c(goal.limit))}` : "Objetivo completado",
        amount: Math.min(room, some, c(goal.remaining) || some), color: null, fill: Math.min(100, goal.progress_percent),
      }))),
  };
}
export function addPart(draft: PlanDraft, item: SourceDto, target: PlanTarget, { id, amount }: Pick<PlanOption, "id" | "amount">): PlanDraft {
  const [kind, account = ""] = target.split(":");
  const part = { budget_id: id, amount: m(amount) };
  if (kind === "t") return { ...draft, transfers: [...draft.transfers, { account_id: id, amount: m(amount), goals: [] }] };
  if (kind === "b") return { ...draft, budgets: [...draft.budgets, part] };
  if (account === item.account_id) return { ...draft, stay: [...draft.stay, part] };
  return {
    ...draft,
    transfers: draft.transfers.map((transfer) => {
      if (transfer.account_id !== account) return transfer;
      const goals = [...transfer.goals, part];
      return { ...transfer, goals, amount: m(Math.max(c(transfer.amount), sumOf(goals))) };
    }),
  };
}

/** Lo que se escribe en un importe o un porcentaje: "1.200,50", "35". Vacío es cero; nulo, no es un número. */
export function planNumber(raw: string) {
  const text = raw.replace(/[€%\s]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
  if (!text) return 0;
  return /^\d{1,10}(\.\d*)?$/.test(text) ? Number(text) : null;
}

export interface PlanRow {
  key: PlanKey;
  name: string;
  color: string;
  value: number;
  /** El importe y el porcentaje como se escriben en su campo. */
  euros: string;
  share: string;
  /** Hasta dónde llega el deslizador y de cuánto en cuánto. */
  scale: number;
  step: number;
  /** Lo que consigue ese dinero, o por qué no puede cambiar más. */
  note: string;
  alert: boolean;
  locked: boolean;
  /** Altura del orbe ahora y con lo asignado, 0–100. */
  fill: number;
  after: number;
}
export interface PlanBox {
  account: string;
  name: string;
  color: string;
  goals: PlanRow[];
  /** "200 € sin objetivo" */
  free: string;
  /** Su movimiento de este mes, si ya está creado. */
  movement: { id: string; done: boolean } | null;
}
interface PlanLimit {
  text: string;
  share: string;
  over: boolean;
  segments: { share: number; color: string }[];
  legend: { text: string; color: string }[];
}

/** Las barras de un reparto en dos colores: objetivos y presupuestos. */
const assigned = (draft: IncomePlan, amount: number) => {
  const { goals, budgets, leftToPlan } = planTotals(draft, amount);
  return [
    { share: goals, color: planColors.goal },
    { share: budgets, color: planColors.budget },
    { share: leftToPlan, color: planColors.free },
  ].filter((segment) => segment.share > 0);
};
/** Lo que se ve del reparto en la estantería; nada si el ingreso no cuenta este mes. */
export function planBadge(item: SourceDto) {
  if (item.kind !== "income" || !item.is_active) return null;
  const draft = planDraft(item);
  const { amount, planned, moved } = totalsOf(draft);
  if (!planned && !moved) return { text: "Sin reparto todavía", segments: [] };
  return { text: `Asignado ${percent(share(planned, amount))}`, segments: assigned(draft, amount) };
}

/** Todo lo que enseña el planificador, ya escrito. */
export function plannerView({ item, accounts, budgets, month }: PlanContext, draft: PlanDraft, stop: PlanStop | null = null) {
  const arrival = planArrival(item);
  const totals = totalsOf(draft);
  const { amount, moved, kept, leftToMove, leftToPlan } = totals;
  const income = item.plan?.month.income ?? null;
  const usual = c(item.amount);
  const landing = nameOf(accounts, item.account_id, "tu cuenta");
  const colorOf = (id: string) => accounts.find((one) => one.id === id)?.color ?? fallbackAccountColor;
  const step = amount >= 100_000 ? 500 : 100;

  const row = (key: PlanKey, name: string, color: string, locked: boolean, value: number, effect: { note: string; fill?: number; after?: number }): PlanRow => ({
    key, name, color, value, locked, step,
    euros: short(value).replace(" €", ""),
    share: percent(share(value, amount)).replace(" %", ""),
    scale: Math.max(step, Math.ceil(amount / step) * step),
    note: stop?.key === key ? stop.text : effect.note,
    alert: stop?.key === key,
    fill: effect.fill ?? 0,
    after: effect.after ?? 0,
  });
  const goalRow = (account: string, part: PlanPart, counted: boolean) => {
    const goal = budgets.find((one) => one.id === part.budget_id);
    const value = c(part.amount);
    const limit = c(goal?.limit);
    // Lo que ya ha llegado está dentro de lo reunido: se cuenta una sola vez.
    const before = c(goal?.current) - (counted ? value : 0);
    const left = limit - before - value;
    const [from, to] = [before, before + value].map((reached) => Math.max(0, Math.min(100, share(reached, limit)))) as [number, number];
    const when = !value ? "" : left <= 0 ? " · conseguido" : ` · ${monthLabel(monthIndex(month) + Math.ceil(left / value))}`;
    return row(`g:${account}:${part.budget_id}`, goal?.name ?? "Objetivo", planColors.goal, isLocked(item, account), value, {
      note: `${Math.round(from)} % → ${Math.round(to)} %${when}`, fill: counted ? to : from, after: to,
    });
  };
  const boxOf = (account: string, whole: number, goals: readonly PlanPart[], movement: PlanBox["movement"], counted: boolean): PlanBox => {
    const free = pos(whole - sumOf(goals));
    return {
      account, name: nameOf(accounts, account, "Cuenta"), color: colorOf(account), movement,
      goals: goals.map((part) => goalRow(account, part, counted)),
      free: free ? `${short(free)} sin objetivo` : whole > 0 ? "Sin hueco libre" : "Vacía",
    };
  };

  const stay = {
    ...boxOf(item.account_id, pos(kept), draft.stay, income && { id: income.id, done: income.state === "Completed" }, income?.state === "Completed"),
    value: pos(kept), amount: short(pos(kept)), share: percent(share(pos(kept), amount)),
    /** Estado del cobro del mes, si está registrado. */
    status: !arrival.registered ? null : arrival.settled ? "Cobrado" : "Pendiente",
    note: `Entra con el cobro de ${item.name}. Es lo que no mueves.`,
  };
  const transfers = draft.transfers.map((transfer) => {
    const movement = movementOf(item, transfer.account_id);
    const value = c(transfer.amount);
    const inside = sumOf(transfer.goals);
    const done = movement?.state === "Completed";
    return {
      ...boxOf(transfer.account_id, value, transfer.goals, movement ? { id: movement.id, done } : null, done),
      row: row(`t:${transfer.account_id}`, nameOf(accounts, transfer.account_id, "Cuenta"), colorOf(transfer.account_id),
        isLocked(item, transfer.account_id), value, {
          note: !value ? "Nada todavía" : !inside ? "Solo cambia de cuenta" : inside < value ? `${short(inside)} en objetivos` : "Toda para objetivos",
        }),
      /** Qué parte del deslizador ya es de sus objetivos, 0–100. */
      inside: value ? Math.min(100, (inside / value) * 100) : 0,
    };
  });
  const budgetRows = draft.budgets.map((part) => {
    const budget = budgets.find((one) => one.id === part.budget_id);
    const value = c(part.amount);
    const limit = budget ? monthlyLimit(budget) : 0;
    const covered = share(value, limit);
    return row(`b:${part.budget_id}`, budget?.name ?? "Presupuesto", planColors.budget, false, value, {
      note: value > limit ? `${short(value - limit)} más que su límite` : value === limit ? `Cubre todo el límite de ${short(limit)}` : `Cubre ${percent(covered)} de ${short(limit)} al mes`,
      fill: Math.min(100, covered), after: Math.min(100, covered),
    });
  });
  const goals = [stay, ...transfers].flatMap((one) =>
    one.goals.map(({ key, name, value }) => ({ key, name, value, account: one.name, text: `${percent(share(value, amount))} · ${short(value)}` })));

  const over = leftToMove < 0 || leftToPlan < 0;
  const move: PlanLimit = {
    text: `${short(moved)} de ${short(amount)}`, share: percent(share(moved, amount)), over: leftToMove < 0,
    segments: [...transfers.map(({ row: { value }, color }) => ({ share: value, color })), { share: kept, color: planColors.kept }].filter((one) => one.share > 0),
    legend: [leftToMove < 0
      ? { text: `Te pasas ${short(-leftToMove)}`, color: planColors.budget }
      : { text: `Se quedan ${short(kept)} en ${landing}`, color: planColors.kept }],
  };
  const assign: PlanLimit = {
    text: `${short(totals.planned)} de ${short(amount)}`, share: percent(share(totals.planned, amount)), over: leftToPlan < 0,
    segments: assigned(draft, amount),
    legend: leftToPlan < 0 ? [{ text: `Te pasas ${short(-leftToPlan)}`, color: planColors.budget }] : [
      { text: `Objetivos ${percent(share(totals.goals, amount))}`, color: planColors.goal },
      { text: `Presupuestos ${percent(share(totals.budgets, amount))}`, color: planColors.budget },
      { text: `Sin asignar ${short(leftToPlan)}`, color: planColors.free },
    ],
  };
  const excess = [
    leftToMove < 0 ? `repartes ${short(-leftToMove)} de más entre cuentas` : "",
    leftToPlan < 0 ? `asignas ${short(-leftToPlan)} de más` : "",
  ].filter(Boolean).join(" y ");

  const used = transfers.filter(({ row: { value } }) => value > 0);
  const missing = used.filter(({ movement }) => !movement);
  const todo = missing.length + (arrival.registered ? 0 : 1);
  // El cobro ya está apuntado, pero todavía no sabe a qué objetivos cuenta.
  const label = arrival.registered && !income && sumOf(draft.stay) > 0;
  const created = income !== null || transfers.some(({ movement }) => movement);
  const done = used.filter(({ movement }) => movement?.done).length + (arrival.settled ? 1 : 0);
  const parts = [
    arrival.registered ? "" : `El cobro de ${short(amount)}`,
    missing.length ? `${plural(missing.length, "transferencia", "transferencias")} por ${short(missing.reduce((sum, one) => sum + one.row.value, 0))}` : "",
  ].filter(Boolean).join(" y ");
  const name = monthName(month);
  return {
    title: `Reparto de ${name}`,
    arrival: {
      ...arrival,
      label: arrival.settled ? "Ha llegado este mes" : "Llega este mes",
      euros: short(amount).replace(" €", ""),
      /** Lo habitual, si este mes es distinto y se puede volver. */
      usual: amount !== usual && arrival.editable ? short(usual) : null,
      note: !arrival.editable ? "Es lo que has registrado. Se cambia en Movimientos." : amount === usual ? "Lo habitual" : `Lo habitual son ${short(usual)}`,
    },
    move, assign, over,
    warning: over ? `${excess[0]!.toUpperCase()}${excess.slice(1)}.` : null,
    stay, transfers, goals, budgets: budgetRows,
    /** Lo que mide cada orbe: el dinero que llega, y cuánto tiene ya un destino. */
    amount, planned: totals.planned, goalsTotal: totals.goals, rest: { value: pos(leftToPlan), text: short(pos(leftToPlan)) },
    footer: {
      title: parts || (label ? "Falta decirle al cobro a qué objetivos cuenta" : created ? `${done} de ${used.length + 1} movimientos hechos` : "El dinero ya está donde lo quieres"),
      note: parts
        ? arrival.registered ? "El cobro ya está registrado, así que no se repite." : "Se crean como pendientes. Lo que se queda entra dentro del cobro."
        : label ? "El cobro ya está registrado, así que no se repite."
          : !created ? "Añade una transferencia o un objetivo para repartirlo."
            : done === used.length + 1 ? `${name[0]!.toUpperCase()}${name.slice(1)} está completo.`
              : "Si cambias el reparto, los pendientes se actualizan. Los hechos no se tocan.",
      action: todo ? `Crear ${plural(todo, "movimiento pendiente", "movimientos pendientes")}` : label ? "Aplicar los objetivos al cobro" : null,
      created,
      /** Queda algo pendiente que creó el reparto. */
      undo: (income?.made && income.state === "Pending") || transfers.some(({ movement, row: { locked } }) => movement && !locked),
    },
  };
}
export type PlannerView = ReturnType<typeof plannerView>;
