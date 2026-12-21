import { Link } from "react-router";
import { eur, percent } from "../../planning/planning.metrics.js";
import { monthName } from "../../sources/sources.metrics.js";
import type { DashboardWidgetProps } from "../dashboard.types.js";
import { cents, formatMoney } from "../dashboard-money.js";
import { madridDate, monthMovements } from "../dashboard-period.js";
import { categoryRanking, elapsedDays } from "../dashboard.metrics.js";
import { WidgetEmpty, WidgetShell } from "./WidgetShell.js";

const segmentColors = ["#24505a", "#b38a4e", "#a9502c", "#15313a"];

/* En qué se va el dinero del mes: las categorías que más pesan, sobre los mismos
   gastos completados que suma el balance del mes. */
export function CategoriesWidget({
  dashboard: { monthly, filters, now },
}: DashboardWidgetProps) {
  const shell = {
    id: "categorias",
    title: "Gasto por categoría",
    to: monthMovements(filters.month, now, { kind: "expense" }),
    door: "Ver gastos",
  };
  const ranking = categoryRanking(monthly.expenses_by_category);
  if (!ranking.rows.length)
    return (
      <WidgetShell {...shell}>
        <WidgetEmpty>Sin gastos completados en este mes.</WidgetEmpty>
      </WidgetShell>
    );

  const total = Number(cents(monthly.expenses));
  const top = ranking.rows[0];
  const days = elapsedDays(filters.month, madridDate(new Date(now)));
  return (
    <WidgetShell
      {...shell}
      label={`Gastado en ${monthName(filters.month)}`}
      big={formatMoney(monthly.expenses)}
      line={`El ${percent(top.share)} ${top.name ? `se va en ${top.name}` : "está sin categoría"}`}
      stats={[
        { label: "Media al día", value: eur(total / days) },
        { label: "Sin categoría", value: eur(ranking.uncategorized) },
      ]}
    >
      <ul className="border-t border-stone-line">
        {ranking.rows.map((row, index) => {
          const color = row.color ?? segmentColors[index % segmentColors.length];
          return (
            <li key={row.category_id ?? "none"} className="border-b border-stone-line last:border-0">
              <Link
                to={monthMovements(filters.month, now, {
                  kind: "expense",
                  category: row.category_id,
                })}
                className="relative -mx-2 flex flex-col gap-1.5 px-2 pb-2.5 pt-2 transition-colors duration-500 hover:bg-[#efe6d4] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold-deep"
              >
                <span className="flex items-baseline gap-2 text-[13px]">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2 shrink-0 rounded-[999px_999px_0_0]"
                    style={{ backgroundColor: color }}
                  />
                  <span className="min-w-0 flex-1 font-semibold [overflow-wrap:anywhere]">
                    {row.name ? `${row.emoji ?? ""} ${row.name}`.trim() : "Sin categoría"}
                  </span>
                  <span className="tabular-nums">{eur(row.cents)}</span>
                  <span className="w-12 text-right text-xs tabular-nums text-ink-muted">
                    {percent(row.share)}
                  </span>
                </span>
                <span aria-hidden="true" className="h-1 bg-stone-line">
                  <span
                    className="block h-full"
                    style={{ width: `${row.share}%`, backgroundColor: color }}
                  />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {ranking.rest ? (
        <p className="mt-auto pt-3 text-xs text-petrol">
          y {ranking.rest.count} más · {eur(ranking.rest.cents)}
        </p>
      ) : null}
    </WidgetShell>
  );
}
