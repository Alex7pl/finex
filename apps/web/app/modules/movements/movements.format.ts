import type { TransactionDto } from "@finex/shared/transactions/transactions.schema.js";
import { formatMoney } from "../dashboard/dashboard-money.js";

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
/* Ingresos en petróleo, gastos en terracota y transferencias en piedra: ni entra ni sale dinero. */
export const kindColor = (kind: TransactionDto["kind"]) =>
  ({
    income: "text-petrol",
    expense: "text-terracotta-deep",
    transfer: "text-ink-muted",
  })[kind];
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

const dayKey = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" });
/* Día en Madrid, `YYYY-MM-DD`: lo que usan los campos de fecha. */
export const madridDay = (date: Date) => dayKey.format(date);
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
    const key = dayKey.format(date);
    const last = groups.at(-1);
    if (last?.key === key) last.items.push(item);
    else groups.push({ key, label: dayName.format(date), items: [item] });
  }
  return groups;
}
