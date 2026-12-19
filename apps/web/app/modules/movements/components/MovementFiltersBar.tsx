import {
  MagnifyingGlassIcon,
  SlidersHorizontalIcon,
  XIcon,
} from "@phosphor-icons/react";
import { Form, Link, useSubmit } from "react-router";
import { AccountMark } from "../../accounts/components/AccountMark.js";
import { formatMoney } from "../../dashboard/dashboard-money.js";
import {
  defaultFilters,
  kinds,
  movementsHref,
  periods,
  states,
  type MovementFilters,
} from "../movements.filters.js";
import type { MovementsData } from "../movements.types.js";

const segment =
  "flex min-h-[42px] items-center gap-1.5 whitespace-nowrap border-r border-stone-line px-3.5 text-[13px] text-ink-soft transition-colors duration-500 last:border-r-0 hover:bg-[#eae2d2] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold-deep aria-[current=true]:bg-primary aria-[current=true]:text-ivory";
const label = "flex flex-col gap-1.5 text-[13px] font-medium text-ink-soft";

/* Grupo de opciones excluyentes. Cada una es un enlace: funciona sin JavaScript y deja el filtro en la dirección. */
function Segments({
  name,
  options,
}: {
  name: string;
  options: readonly { label: string; to: string; active: boolean; count?: number }[];
}) {
  return (
    <div
      role="group"
      aria-label={name}
      className="flex flex-wrap border border-stone-strong bg-ivory-soft"
    >
      {options.map((option) => (
        <Link
          key={option.label}
          to={option.to}
          preventScrollReset
          aria-current={option.active ? "true" : undefined}
          className={segment}
        >
          {option.label}
          {option.count === undefined ? null : (
            <span
              className={`font-mono text-[11px] ${option.active ? "text-gold" : "text-gold-ink"}`}
            >
              {option.count}
            </span>
          )}
        </Link>
      ))}
    </div>
  );
}

export function MovementFiltersBar({ data }: { data: MovementsData }) {
  const { filters, accounts, budgets, categories, list } = data;
  const submit = useSubmit();
  // Cambiar un filtro cierra el detalle: el movimiento abierto puede salir de la lista.
  const href = (changes: Partial<MovementFilters>) =>
    movementsHref(filters, { movement: null, ...changes });
  const moreCount = [
    filters.budget,
    filters.category,
    filters.state,
    filters.min,
    filters.max,
  ].filter(Boolean).length;
  const name = (items: readonly { id: string; name: string | null }[], id: string) =>
    items.find((item) => item.id === id)?.name ?? "Desconocido";
  const tokens: { label: string; to: string }[] = [
    ...(filters.q ? [{ label: `“${filters.q}”`, to: href({ q: "" }) }] : []),
    ...(filters.kind
      ? [
          {
            label: kinds.find((kind) => kind.value === filters.kind)!.label,
            to: href({ kind: null }),
          },
        ]
      : []),
    ...filters.accounts.map((id) => ({
      label: name(accounts, id),
      to: href({ accounts: filters.accounts.filter((other) => other !== id) }),
    })),
    ...(filters.budget
      ? [{ label: name(budgets, filters.budget), to: href({ budget: null }) }]
      : []),
    ...(filters.category
      ? [{ label: name(categories, filters.category), to: href({ category: null }) }]
      : []),
    ...(filters.state
      ? [
          {
            label: states.find((state) => state.value === filters.state)!.label,
            to: href({ state: null }),
          },
        ]
      : []),
    ...(filters.min
      ? [{ label: `Desde ${formatMoney(filters.min)}`, to: href({ min: "" }) }]
      : []),
    ...(filters.max
      ? [{ label: `Hasta ${formatMoney(filters.max)}`, to: href({ max: "" }) }]
      : []),
  ];

  return (
    <Form
      method="get"
      action="/movements"
      preventScrollReset
      aria-label="Filtros"
      className="flex flex-col gap-3.5 border-b border-border pb-5"
    >
      {/* Los filtros que se eligen con enlaces viajan también con el formulario. */}
      {filters.period !== defaultFilters.period ? (
        <input type="hidden" name="period" value={filters.period} />
      ) : null}
      {filters.kind ? <input type="hidden" name="kind" value={filters.kind} /> : null}
      {filters.state ? <input type="hidden" name="state" value={filters.state} /> : null}
      {filters.accounts.map((id) => (
        <input key={id} type="hidden" name="account" value={id} />
      ))}

      <div className="flex flex-wrap items-center gap-2.5">
        <label className="relative flex flex-[1_1_280px]">
          <span className="sr-only">Buscar movimientos</span>
          <MagnifyingGlassIcon
            aria-hidden="true"
            size={16}
            className="pointer-events-none absolute left-3.5 top-3.5 text-ink-muted"
          />
          <input
            key={filters.q}
            type="search"
            name="q"
            defaultValue={filters.q}
            maxLength={200}
            placeholder="Busca por concepto, cuenta, presupuesto u objetivo"
            className="field w-full pl-10 pr-3 text-sm"
          />
        </label>
        <Segments
          name="Periodo"
          options={periods.map((period) => ({
            label: period.label,
            to: href({ period: period.value }),
            active: filters.period === period.value,
          }))}
        />
        <label className="flex items-center gap-2 text-[13px] text-ink-muted">
          Ordenar
          <select
            name="sort"
            defaultValue={filters.sort}
            onChange={(event) => submit(event.currentTarget.form)}
            className="field px-3 text-sm"
          >
            <option value="date">Más recientes</option>
            <option value="amount">Mayor importe</option>
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <Segments
          name="Tipo de movimiento"
          options={[
            {
              label: "Todos",
              to: href({ kind: null }),
              active: filters.kind === null,
              count: filters.kind === null ? list.total : undefined,
            },
            ...kinds.map((kind) => ({
              label: kind.label,
              to: href({ kind: kind.value }),
              active: filters.kind === kind.value,
              // Con un tipo elegido, la API solo cuenta ese tipo.
              count:
                filters.kind === null || filters.kind === kind.value
                  ? list.summary.counts[kind.value]
                  : undefined,
            })),
          ]}
        />
        <span aria-hidden="true" className="hidden h-6 w-px bg-border sm:block" />
        <div role="group" aria-label="Cuentas" className="flex flex-wrap gap-1.5">
          {accounts.map((account) => {
            const active = filters.accounts.includes(account.id);
            return (
              <Link
                key={account.id}
                preventScrollReset
                to={href({
                  accounts: active
                    ? filters.accounts.filter((id) => id !== account.id)
                    : [...filters.accounts, account.id],
                })}
                aria-current={active ? "true" : undefined}
                className="inline-flex min-h-10 items-center gap-2 border border-stone-strong px-3 text-[13px] text-ink-soft transition-colors duration-500 hover:bg-[#eae2d2] focus-visible:outline-2 focus-visible:outline-gold-deep aria-[current=true]:border-petrol aria-[current=true]:bg-[#fffdf9] aria-[current=true]:text-ink aria-[current=true]:shadow-[inset_0_0_0_1px_var(--color-petrol)]"
              >
                <AccountMark color={account.color} />
                {account.name}
                {active ? <span className="sr-only">, filtro activo</span> : null}
              </Link>
            );
          })}
        </div>
      </div>

      <details
        open={moreCount > 0}
        className="group border border-[#d3c8b3] bg-ivory-soft"
      >
        <summary className="flex min-h-[42px] cursor-pointer list-none items-center gap-2 px-3.5 text-[13px] font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold-deep [&::-webkit-details-marker]:hidden">
          <SlidersHorizontalIcon aria-hidden="true" size={16} />
          Más filtros
          {moreCount ? (
            <span className="font-mono text-[11px] text-gold-ink">· {moreCount}</span>
          ) : null}
        </summary>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,220px),1fr))] gap-4 border-t border-stone-line p-[18px]">
          <label className={label}>
            Presupuesto u objetivo
            <select
              name="budget"
              defaultValue={filters.budget ?? ""}
              onChange={(event) => submit(event.currentTarget.form)}
              className="field px-3 text-sm font-normal"
            >
              <option value="">Cualquiera</option>
              {budgets.map((budget) => (
                <option key={budget.id} value={budget.id}>
                  {budget.name ?? "Presupuesto"}
                  {budget.direction === "saving" ? " (objetivo)" : ""}
                </option>
              ))}
            </select>
          </label>
          <label className={label}>
            Categoría
            <select
              name="category"
              defaultValue={filters.category ?? ""}
              onChange={(event) => submit(event.currentTarget.form)}
              className="field px-3 text-sm font-normal"
            >
              <option value="">Cualquiera</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <div className={label}>
            Estado
            <Segments
              name="Estado"
              options={[
                { label: "Todos", to: href({ state: null }), active: filters.state === null },
                ...states.map((state) => ({
                  label: state.label,
                  to: href({ state: state.value }),
                  active: filters.state === state.value,
                })),
              ]}
            />
          </div>
          <fieldset className={label}>
            <legend className="mb-1.5">Importe</legend>
            <div className="flex items-center gap-2 font-normal">
              <label className="flex flex-1">
                <span className="sr-only">Importe mínimo</span>
                <input
                  key={filters.min}
                  name="min"
                  inputMode="decimal"
                  defaultValue={filters.min.replace(".", ",")}
                  placeholder="Desde €"
                  className="field w-full min-w-0 px-3 text-sm"
                />
              </label>
              <span aria-hidden="true" className="text-ink-muted">–</span>
              <label className="flex flex-1">
                <span className="sr-only">Importe máximo</span>
                <input
                  key={filters.max}
                  name="max"
                  inputMode="decimal"
                  defaultValue={filters.max.replace(".", ",")}
                  placeholder="Hasta €"
                  className="field w-full min-w-0 px-3 text-sm"
                />
              </label>
              <button
                type="submit"
                className="action-secondary min-h-11 rounded-control px-3.5 text-[13px] font-medium"
              >
                Aplicar
              </button>
            </div>
          </fieldset>
        </div>
      </details>

      {tokens.length ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-ink-muted">Filtrando por</span>
          {tokens.map((token) => (
            <Link
              key={token.to}
              to={token.to}
              preventScrollReset
              aria-label={`Quitar filtro ${token.label}`}
              className="inline-flex min-h-8 items-center gap-1.5 border border-border bg-parchment pl-2.5 pr-1.5 text-xs text-secondary-foreground transition-colors duration-500 hover:bg-[#eadcc1] focus-visible:outline-2 focus-visible:outline-gold-deep"
            >
              {token.label}
              <XIcon aria-hidden="true" size={14} />
            </Link>
          ))}
          <Link
            to={movementsHref(defaultFilters, { period: filters.period })}
            preventScrollReset
            className="px-1 py-1.5 text-[13px] text-petrol underline-offset-4 hover:underline"
          >
            Limpiar todo
          </Link>
        </div>
      ) : null}
    </Form>
  );
}
