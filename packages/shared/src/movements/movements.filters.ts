import { madridDay } from "../dates.js";
import { formatMoney } from "../money.js";

/* Los filtros de la lista de movimientos y cómo se piden a la API. */

export const periods = [
  { value: "month", label: "Este mes" },
  { value: "quarter", label: "3 meses" },
  { value: "year", label: "Este año" },
  { value: "all", label: "Todo" },
] as const;
export const kinds = [
  { value: "income", label: "Ingresos" },
  { value: "expense", label: "Gastos" },
  { value: "transfer", label: "Transferencias" },
] as const;
export const states = [
  { value: "pending", label: "Pendientes" },
  { value: "completed", label: "Completados" },
] as const;

export type MovementPeriod = (typeof periods)[number]["value"];
export type MovementKind = (typeof kinds)[number]["value"];
export type MovementStateFilter = (typeof states)[number]["value"];

export interface MovementFilters {
  q: string;
  period: MovementPeriod;
  sort: "date" | "amount";
  kind: MovementKind | null;
  accounts: readonly string[];
  budget: string | null;
  category: string | null;
  state: MovementStateFilter | null;
  min: string;
  max: string;
  page: number;
  /** Movimiento abierto en el detalle. */
  movement: string | null;
}

export const defaultFilters: MovementFilters = {
  q: "",
  period: "quarter",
  sort: "date",
  kind: null,
  accounts: [],
  budget: null,
  category: null,
  state: null,
  min: "",
  max: "",
  page: 1,
  movement: null,
};

export const pageSize = 30;

/* Primer día del periodo, o nada si se pide todo. */
export function periodStart(period: MovementPeriod, now: Date) {
  if (period === "all") return null;
  if (period === "quarter")
    return madridDay(new Date(now.getTime() - 90 * 86_400_000));
  const today = madridDay(now);
  return period === "month" ? `${today.slice(0, 7)}-01` : `${today.slice(0, 4)}-01-01`;
}

/* Consulta para GET /transactions. */
export function apiQuery(filters: MovementFilters, now: Date) {
  const params = new URLSearchParams({
    page: String(filters.page),
    limit: String(pageSize),
    sortBy: filters.sort,
    sortOrder: "desc",
  });
  if (filters.q) params.set("search", filters.q);
  const start = periodStart(filters.period, now);
  if (start) params.set("dateFrom", start);
  if (filters.kind) params.set("kind", filters.kind);
  if (filters.accounts.length)
    params.set("accountId", filters.accounts.join(","));
  if (filters.budget) params.set("budgetId", filters.budget);
  if (filters.category) params.set("categoryId", filters.category);
  if (filters.state)
    params.set(
      "state",
      filters.state === "pending" ? "Pending,Mixed" : "Completed",
    );
  if (filters.min) params.set("minAmount", filters.min);
  if (filters.max) params.set("maxAmount", filters.max);
  return params;
}

/* Qué saldo enseña cada fila: el de las cuentas elegidas, o el de todas. */
export function balanceLabel(
  selected: readonly string[],
  accounts: readonly { id: string; name: string }[],
) {
  const chosen = accounts.filter((account) => selected.includes(account.id));
  if (chosen.length === 0) return "Saldo total de tus cuentas";
  if (chosen.length === 1) return `Saldo de ${chosen[0]!.name}`;
  return `Saldo de las ${chosen.length} cuentas elegidas`;
}

type Named = readonly { id: string; name: string | null }[];
/* Los filtros puestos, con sus nombres, y lo que cambia al quitar cada uno. El periodo no
   cuenta: siempre hay uno. */
export function filterTokens(
  filters: MovementFilters,
  { accounts, budgets, categories }: { accounts: Named; budgets: Named; categories: Named },
): { label: string; clear: Partial<MovementFilters> }[] {
  const name = (items: Named, id: string) =>
    items.find((item) => item.id === id)?.name ?? "Desconocido";
  const label = (options: readonly { value: string; label: string }[], value: string) =>
    options.find((option) => option.value === value)!.label;
  const tokens: { label: string; clear: Partial<MovementFilters> }[] = [];
  if (filters.q) tokens.push({ label: `“${filters.q}”`, clear: { q: "" } });
  if (filters.kind) tokens.push({ label: label(kinds, filters.kind), clear: { kind: null } });
  for (const id of filters.accounts)
    tokens.push({
      label: name(accounts, id),
      clear: { accounts: filters.accounts.filter((other) => other !== id) },
    });
  if (filters.budget) tokens.push({ label: name(budgets, filters.budget), clear: { budget: null } });
  if (filters.category)
    tokens.push({ label: name(categories, filters.category), clear: { category: null } });
  if (filters.state) tokens.push({ label: label(states, filters.state), clear: { state: null } });
  if (filters.min) tokens.push({ label: `Desde ${formatMoney(filters.min)}`, clear: { min: "" } });
  if (filters.max) tokens.push({ label: `Hasta ${formatMoney(filters.max)}`, clear: { max: "" } });
  return tokens;
}
