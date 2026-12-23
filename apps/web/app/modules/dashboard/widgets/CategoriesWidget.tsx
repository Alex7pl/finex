import { categoriesSummary } from "@finex/shared/dashboard/dashboard.widgets.js";
import { Link } from "react-router";
import type { DashboardWidgetProps } from "../dashboard.types.js";
import { monthMovements } from "../dashboard.url.js";
import { WidgetEmpty, WidgetShell } from "./WidgetShell.js";

/* En qué se va el dinero del mes, con las barras de cada categoría. */
export function CategoriesWidget({ dashboard }: DashboardWidgetProps) {
  const { filters, now } = dashboard;
  const shell = {
    widget: "categories",
    to: monthMovements(filters.month, now, { kind: "expense" }),
  } as const;
  const summary = categoriesSummary(dashboard);
  if (!summary)
    return (
      <WidgetShell {...shell}>
        <WidgetEmpty widget="categories" />
      </WidgetShell>
    );

  const { rows, rest, ...figures } = summary;
  return (
    <WidgetShell {...shell} {...figures}>
      <ul className="border-t border-stone-line">
        {rows.map((row) => (
          <li key={row.id ?? "none"} className="border-b border-stone-line last:border-0">
            <Link
              to={monthMovements(filters.month, now, {
                kind: "expense",
                category: row.id,
              })}
              className="relative -mx-2 flex flex-col gap-1.5 px-2 pb-2.5 pt-2 transition-colors duration-500 hover:bg-[#efe6d4] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold-deep"
            >
              <span className="flex items-baseline gap-2 text-[13px]">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2 shrink-0 rounded-[999px_999px_0_0]"
                  style={{ backgroundColor: row.color }}
                />
                <span className="min-w-0 flex-1 font-semibold [overflow-wrap:anywhere]">
                  {row.name}
                </span>
                <span className="tabular-nums">{row.amount}</span>
                <span className="w-12 text-right text-xs tabular-nums text-ink-muted">
                  {row.shareText}
                </span>
              </span>
              <span aria-hidden="true" className="h-1 bg-stone-line">
                <span
                  className="block h-full"
                  style={{ width: `${row.share}%`, backgroundColor: row.color }}
                />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {rest ? <p className="mt-auto pt-3 text-xs text-petrol">{rest}</p> : null}
    </WidgetShell>
  );
}
