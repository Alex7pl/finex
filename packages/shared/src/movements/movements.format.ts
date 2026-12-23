import type { TransactionDetail, TransactionDto } from "../transactions/transactions.schema.js";
import { madridDay } from "../dates.js";
import { cents, formatMoney, signedMoney } from "../money.js";

export function transactionAmount(transaction: TransactionDto) {
  const abs = transaction.amount.replace(/^-/, "");
  return `${transaction.kind === "income" ? "+" : transaction.kind === "expense" ? "−" : ""}${formatMoney(abs)}`;
}
/* Cuentas de destino de un movimiento, sin repetir. */
export function destinations(transaction: TransactionDto) {
  return [
    ...new Map(
      transaction.splits.map((split) => [split.account.id, split.account]),
    ).values(),
  ];
}
export function transferRoute(transaction: TransactionDto) {
  const names = destinations(transaction).map((account) => account.name);
  return `${transaction.from_account?.name ?? "Origen sin cuenta"} → ${names.join(", ") || "Sin destino"}`;
}
export const stateLabel = (state: string) =>
  ({
    Completed: "Completado",
    Pending: "Pendiente",
    Mixed: "Parcialmente completado",
  })[state] ?? state;
export const kindLabel = (kind: TransactionDto["kind"]) =>
  ({ income: "Ingreso", expense: "Gasto", transfer: "Transferencia" })[kind];
export const movementTitle = (transaction: TransactionDto) =>
  transaction.description ||
  (transaction.kind === "transfer"
    ? "Transferencia"
    : "Movimiento sin descripción");
/* Presupuestos y objetivos a los que cuenta el movimiento, sin repetir. */
export function budgetNames(transaction: TransactionDto) {
  return [
    ...new Set(
      transaction.splits.flatMap((split) =>
        split.budget ? [split.budget.name ?? "Presupuesto"] : [],
      ),
    ),
  ];
}

const dayName = new Intl.DateTimeFormat("es-ES", {
  timeZone: "Europe/Madrid",
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});
export const timeOfDay = (value: string) =>
  new Intl.DateTimeFormat("es-ES", {
    timeZone: "Europe/Madrid",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
export const longDate = (value: string) =>
  new Intl.DateTimeFormat("es-ES", {
    timeZone: "Europe/Madrid",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));

/* Agrupa por día de Madrid respetando el orden recibido. */
export function groupByDay<T extends { created_at: string }>(
  items: readonly T[],
) {
  const groups: { key: string; label: string; items: T[] }[] = [];
  for (const item of items) {
    const date = new Date(item.created_at);
    const key = madridDay(date);
    const last = groups.at(-1);
    if (last?.key === key) last.items.push(item);
    else groups.push({ key, label: dayName.format(date), items: [item] });
  }
  return groups;
}

export type Party = { name: string; color?: string | null };
/* De dónde sale y a dónde va el dinero, en una línea. Un ingreso viene de su origen
   y llega a cuentas; un gasto sale de cuentas hacia el presupuesto al que cuenta. */
export function movementRoute(transaction: TransactionDto): {
  from: Party[];
  to: Party[];
  note: string | null;
} {
  const accounts = destinations(transaction);
  const budgets = budgetNames(transaction);
  if (transaction.kind === "expense")
    return {
      from: accounts,
      to: budgets.length
        ? budgets.map((name) => ({ name }))
        : [{ name: "Sin asignar" }],
      note: null,
    };
  return {
    from:
      transaction.kind === "transfer"
        ? [transaction.from_account ?? { name: "Origen sin cuenta" }]
        : [{ name: transaction.source?.name ?? "Ingreso" }],
    to: accounts.length ? accounts : [{ name: "Sin destino" }],
    note: budgets.length ? `cuenta para ${budgets.join(", ")}` : null,
  };
}

export type Endpoint = Party & { key: string; sub: string };
/* Extremos del movimiento en su detalle: quién pone el dinero y quién lo recibe. */
export function endpoints(movement: TransactionDetail): { from: Endpoint[]; to: Endpoint[] } {
  const accounts: Endpoint[] = destinations(movement).map((account) => ({
    key: account.id,
    name: account.name,
    sub: "Cuenta",
    color: account.color,
  }));
  if (movement.kind === "transfer")
    return {
      from: [
        {
          key: "from",
          name: movement.from_account?.name ?? "Origen sin cuenta",
          sub: "Cuenta",
          color: movement.from_account?.color ?? null,
        },
      ],
      to: accounts,
    };
  if (movement.kind === "income")
    return {
      from: [
        {
          key: "source",
          name: movement.source?.name ?? "Ingreso",
          sub: movement.source ? "Ingreso recurrente" : "Origen sin registrar",
        },
      ],
      to: accounts,
    };
  const budgets = movement.splits.flatMap((split) => (split.budget ? [split.budget] : []));
  return {
    from: accounts,
    to: budgets.length
      ? [...new Map(budgets.map((budget) => [budget.id, budget])).values()].map((budget) => ({
          key: budget.id,
          name: budget.name ?? "Presupuesto",
          sub: budget.direction === "saving" ? "Objetivo" : "Presupuesto",
        }))
      : [
          {
            key: "expense",
            name: movement.source?.name ?? "Gasto",
            sub: "Sin presupuesto",
          },
        ],
  };
}

/* El saldo de cada cuenta antes y después del movimiento, con barras a la misma escala. */
export function balanceEffects(movement: TransactionDetail) {
  const size = (value: string) => {
    const amount = cents(value);
    return amount < 0n ? -amount : amount;
  };
  const scale = movement.effects
    .flatMap((effect) => [size(effect.before), size(effect.after)])
    .reduce((max, value) => (value > max ? value : max), 1n);
  const width = (value: string) => Number((size(value) * 100n) / scale);
  return movement.effects.map((effect) => {
    const change = cents(effect.after) - cents(effect.before);
    return {
      ...effect,
      change: Number(change),
      changeText: change ? signedMoney(change) : "Sin cambios",
      beforeWidth: width(effect.before),
      afterWidth: width(effect.after),
      waiting:
        cents(effect.pending) > 0n
          ? `Quedan ${formatMoney(effect.pending)} pendientes en esta cuenta. El saldo cambiará cuando los completes.`
          : null,
    };
  });
}
