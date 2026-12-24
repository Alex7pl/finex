import { transactionsSummary } from "@finex/shared/dashboard/dashboard.widgets.js";
import { groupByDay } from "@finex/shared/movements/movements.format.js";
import { MovementRow } from "../../movements/components/MovementList.js";
import type { DashboardWidgetProps } from "../dashboard.types.js";
import { periodMovements } from "../dashboard.url.js";
import { WidgetEmpty, WidgetShell } from "./WidgetShell.js";

/* Lo último que ha pasado, con la misma fila que la página de Movimientos. Buscar,
   filtrar y abrir el detalle se hacen allí. */
export function TransactionsWidget({ dashboard }: DashboardWidgetProps) {
  const { transactions, filters, now } = dashboard;
  const shell = { widget: "transactions", to: periodMovements(filters, now) } as const;
  const summary = transactionsSummary(dashboard);
  if (!summary)
    return (
      <WidgetShell {...shell}>
        <WidgetEmpty widget="transactions" />
      </WidgetShell>
    );

  const { rest, ...figures } = summary;
  return (
    <WidgetShell {...shell} {...figures}>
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
                to={periodMovements(filters, now, { movement: transaction.id })}
              />
            ))}
          </ul>
        </section>
      ))}
      {rest ? <p className="mt-auto pt-3 text-xs text-petrol">{rest}</p> : null}
    </WidgetShell>
  );
}
