import { Schema } from "effect";
import { parseAmountInput } from "../accounts/accounts.form.js";

/* Los filtros viven en la dirección de la página: recargarla o compartirla
   enseña la misma lista. Aquí se leen, se escriben y se traducen a la API. */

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

const isUuid = Schema.is(Schema.UUID);
const oneOf = <T extends string>(
  options: readonly { value: T }[],
  value: string | null,
): T | null =>
  options.find((option) => option.value === value)?.value ?? null;
const uuid = (value: string | null) => (value && isUuid(value) ? value : null);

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

/* Lo que no se entiende se ignora: una dirección vieja o mal escrita enseña la lista sin ese filtro. */
export function parseFilters(params: URLSearchParams): MovementFilters {
  const page = Number(params.get("page"));
  return {
    q: (params.get("q") ?? "").trim().slice(0, 200),
    period: oneOf(periods, params.get("period")) ?? defaultFilters.period,
    sort: params.get("sort") === "amount" ? "amount" : "date",
    kind: oneOf(kinds, params.get("kind")),
    accounts: [...new Set(params.getAll("account").filter(isUuid))],
    budget: uuid(params.get("budget")),
    category: uuid(params.get("category")),
    state: oneOf(states, params.get("state")),
    min: parseAmountInput(params.get("min") ?? "") ?? "",
    max: parseAmountInput(params.get("max") ?? "") ?? "",
    page: Number.isInteger(page) && page > 0 && page <= 1_000_000 ? page : 1,
    movement: uuid(params.get("movement")),
  };
}

/* Dirección de la página con estos filtros; los que valen lo de siempre no se escriben. */
export function movementsHref(
  filters: MovementFilters,
  changes: Partial<MovementFilters> = {},
) {
  // Cambiar un filtro vuelve a la primera página, salvo que se pida otra.
  const next = { ...filters, page: 1, ...changes };
  const params = new URLSearchParams();
  if (next.q) params.set("q", next.q);
  if (next.period !== defaultFilters.period) params.set("period", next.period);
  if (next.sort !== "date") params.set("sort", next.sort);
  if (next.kind) params.set("kind", next.kind);
  for (const account of next.accounts) params.append("account", account);
  if (next.budget) params.set("budget", next.budget);
  if (next.category) params.set("category", next.category);
  if (next.state) params.set("state", next.state);
  if (next.min) params.set("min", next.min);
  if (next.max) params.set("max", next.max);
  if (next.page > 1) params.set("page", String(next.page));
  if (next.movement) params.set("movement", next.movement);
  const query = params.toString();
  return query ? `/movements?${query}` : "/movements";
}

export const pageSize = 30;

const madridDate = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Madrid",
});

/* Primer día del periodo, o nada si se pide todo. */
export function periodStart(period: MovementPeriod, now: Date) {
  if (period === "all") return null;
  if (period === "quarter")
    return madridDate.format(new Date(now.getTime() - 90 * 86_400_000));
  const today = madridDate.format(now);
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
