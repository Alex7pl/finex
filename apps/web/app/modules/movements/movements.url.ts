import { parseAmountInput } from "@finex/shared/accounts/accounts.form.js";
import {
  defaultFilters,
  kinds,
  periods,
  states,
  type MovementFilters,
} from "@finex/shared/movements/movements.filters.js";
import { Schema } from "effect";

/* Los filtros viven en la dirección de la página: recargarla o compartirla
   enseña la misma lista. Aquí se leen y se escriben. */

const isUuid = Schema.is(Schema.UUID);
const oneOf = <T extends string>(
  options: readonly { value: T }[],
  value: string | null,
): T | null =>
  options.find((option) => option.value === value)?.value ?? null;
const uuid = (value: string | null) => (value && isUuid(value) ? value : null);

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
