import {
  ArrowDownLeftIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  ArrowsLeftRightIcon,
} from "@phosphor-icons/react";
import { Link } from "react-router";
import type { TransactionListItem } from "@finex/shared/transactions/transactions.schema.js";
import { AccountMark } from "../../accounts/components/AccountMark.js";
import { formatMoney } from "../../dashboard/dashboard-money.js";
import {
  balanceLabel,
  defaultFilters,
  movementsHref,
  pageSize,
} from "../movements.filters.js";
import {
  budgetNames,
  destinations,
  groupByDay,
  kindColor,
  movementTitle,
  timeOfDay,
  transactionAmount,
} from "../movements.format.js";
import type { MovementsData } from "../movements.types.js";

const kindIcon = {
  income: { Icon: ArrowDownLeftIcon, className: "bg-[#e3ecea] text-petrol" },
  expense: { Icon: ArrowUpRightIcon, className: "bg-[#f3e3da] text-terracotta-deep" },
  transfer: { Icon: ArrowsLeftRightIcon, className: "bg-ivory text-ink-muted" },
};

type Party = { name: string; color?: string | null };

/* De dónde sale y a dónde va el dinero, en una línea. Un ingreso viene de su origen
   y llega a cuentas; un gasto sale de cuentas hacia el presupuesto al que cuenta. */
export function movementRoute(transaction: TransactionListItem): {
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

function Parties({ items }: { items: readonly Party[] }) {
  return (
    <span className="inline-flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      {items.map((item) => (
        <span key={item.name} className="inline-flex items-center gap-1.5">
          {item.color === undefined ? null : <AccountMark color={item.color} />}
          {item.name}
        </span>
      ))}
    </span>
  );
}

const rowGrid =
  "grid grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-4 px-4 sm:grid-cols-[36px_minmax(0,1fr)_116px_132px] sm:px-6";

export function MovementList({ data }: { data: MovementsData }) {
  const { list, filters, accounts } = data;
  // Agrupar por día solo tiene sentido en orden de fecha.
  const groups =
    filters.sort === "date"
      ? groupByDay(list.items)
      : [{ key: "all", label: "De mayor a menor importe", items: [...list.items] }];
  const pages = Math.max(1, Math.ceil(list.total / pageSize));

  return (
    <section
      aria-labelledby="movements-list-title"
      className="flex min-w-0 flex-[999_1_560px] flex-col gap-3"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="movements-list-title" className="text-[15px] font-semibold">
          {list.total === 1 ? "1 movimiento" : `${list.total.toLocaleString("es-ES")} movimientos`}
        </h2>
        <p className="hidden text-xs text-ink-muted sm:block">
          {balanceLabel(filters.accounts, accounts)}, después de cada movimiento
        </p>
      </div>

      {list.items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 border border-[#d3c8b3] bg-ivory-soft px-6 py-14 text-center">
          <span
            aria-hidden="true"
            className="h-[54px] w-11 rounded-[999px_999px_0_0] border border-dashed border-gold-deep"
          />
          <p className="text-[15px] font-semibold">Nada con estos filtros</p>
          <p className="max-w-[320px] text-[13px] text-ink-muted">
            Prueba a ampliar el periodo o a quitar algún filtro.
          </p>
          <Link
            to={movementsHref(defaultFilters, { period: "all" })}
            className="action-secondary flex min-h-[42px] items-center rounded-control px-3.5 text-[13px] font-medium"
          >
            Quitar todos los filtros
          </Link>
        </div>
      ) : (
        <div className="border border-[#d3c8b3] bg-ivory-soft">
          {groups.map((group) => (
            <section key={group.key} aria-label={group.label}>
              <h3 className="border-b border-stone-line bg-ivory px-4 py-2.5 font-mono text-[11px] font-normal uppercase tracking-[0.12em] text-gold-ink sm:px-6">
                {group.label}
              </h3>
              <ul>
                {group.items.map((transaction) => {
                  const { Icon, className } = kindIcon[transaction.kind];
                  const route = movementRoute(transaction);
                  const selected = transaction.id === filters.movement;
                  return (
                    <li key={transaction.id}>
                      <Link
                        to={movementsHref(filters, {
                          page: filters.page,
                          movement: selected ? null : transaction.id,
                        })}
                        preventScrollReset
                        aria-current={selected ? "true" : undefined}
                        className={`${rowGrid} border-b border-stone-line py-3.5 transition-colors duration-500 hover:bg-background focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold-deep aria-[current=true]:bg-parchment`}
                      >
                        <span
                          aria-hidden="true"
                          className={`grid size-9 place-items-center ${className}`}
                        >
                          <Icon size={16} />
                        </span>
                        <span className="flex min-w-0 flex-col gap-1">
                          <span className="flex min-w-0 items-center gap-2">
                            <span className="truncate text-sm font-semibold">
                              {movementTitle(transaction)}
                            </span>
                            {transaction.state === "Completed" ? null : (
                              <span className="shrink-0 border border-dashed border-gold-deep px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-gold-ink">
                                {transaction.state === "Pending" ? "Pendiente" : "En parte"}
                              </span>
                            )}
                          </span>
                          <span className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
                            <Parties items={route.from} />
                            <ArrowRightIcon
                              size={14}
                              role="img"
                              aria-label="hacia"
                              className="shrink-0 text-gold-deep"
                            />
                            <Parties items={route.to} />
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {timeOfDay(transaction.created_at)}
                            </span>
                            {route.note ? (
                              <span className="text-gold-ink">· {route.note}</span>
                            ) : null}
                          </span>
                        </span>
                        <span
                          className={`whitespace-nowrap text-right text-sm tabular-nums ${kindColor(transaction.kind)}`}
                        >
                          {transactionAmount(transaction)}
                        </span>
                        <span className="hidden whitespace-nowrap text-right text-sm font-semibold tabular-nums sm:block">
                          <span className="sr-only">Saldo después: </span>
                          {formatMoney(transaction.balance_after)}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      {pages > 1 ? (
        <nav
          aria-label="Paginación de movimientos"
          className="flex items-center justify-between gap-3 text-[13px]"
        >
          {filters.page > 1 ? (
            <Link
              className="action-secondary flex min-h-10 items-center rounded-control px-3.5"
              to={movementsHref(filters, { page: filters.page - 1, movement: null })}
            >
              Anteriores
            </Link>
          ) : (
            <span />
          )}
          <span className="text-ink-muted">
            Página {filters.page} de {pages}
          </span>
          {list.has_more ? (
            <Link
              className="action-secondary flex min-h-10 items-center rounded-control px-3.5"
              to={movementsHref(filters, { page: filters.page + 1, movement: null })}
            >
              Siguientes
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </section>
  );
}
