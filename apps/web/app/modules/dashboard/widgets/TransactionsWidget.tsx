import { MovementRow } from "../../movements/components/MovementList.js";
import { groupByDay } from "../../movements/movements.format.js";
import { monthName } from "../../sources/sources.metrics.js";
import type { DashboardWidgetProps } from "../dashboard.types.js";
import { monthMovements } from "../dashboard-period.js";
import { WidgetEmpty, WidgetShell } from "./WidgetShell.js";

const kinds = [
  ["income", "ingreso", "ingresos"],
  ["expense", "gasto", "gastos"],
  ["transfer", "transferencia", "transferencias"],
] as const;

/* Lo último que ha pasado, con la misma fila que la página de Movimientos. Buscar,
   filtrar y abrir el detalle se hacen allí. */
export function TransactionsWidget({
  dashboard: { transactions, filters, now },
}: DashboardWidgetProps) {
  const month = monthName(filters.month);
  const shell = {
    id: "movimientos",
    title: "Últimos movimientos",
    to: monthMovements(filters.month, now),
    door: "Ver todos",
  };
  if (!transactions.items.length)
    return (
      <WidgetShell {...shell}>
        <WidgetEmpty>No hay movimientos en {month}.</WidgetEmpty>
      </WidgetShell>
    );

  const { counts } = transactions.summary;
  const rest = transactions.total - transactions.items.length;
  return (
    <WidgetShell
      {...shell}
      label={`En ${month}`}
      big={
        transactions.total === 1
          ? "1 movimiento"
          : `${transactions.total.toLocaleString("es-ES")} movimientos`
      }
      line={kinds
        .filter(([kind]) => counts[kind])
        .map(([kind, one, many]) => `${counts[kind]} ${counts[kind] === 1 ? one : many}`)
        .join(" · ")}
    >
      {groupByDay(transactions.items).map((group) => (
        <section key={group.key} aria-label={group.label}>
          <h3 className="border-b border-stone-line pb-2 pt-3 font-mono text-[11px] font-normal uppercase tracking-[0.12em] text-gold-ink">
            {group.label}
          </h3>
          <ul>
            {group.items.map((transaction) => (
              <MovementRow
                key={transaction.id}
                transaction={transaction}
                to={monthMovements(filters.month, now, { movement: transaction.id })}
              />
            ))}
          </ul>
        </section>
      ))}
      {rest > 0 ? (
        <p className="mt-auto pt-3 text-xs text-petrol">y {rest} más</p>
      ) : null}
    </WidgetShell>
  );
}
