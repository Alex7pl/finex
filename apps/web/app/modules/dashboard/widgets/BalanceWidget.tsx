import { balanceChart } from "@finex/shared/charts.js";
import { compactEuro } from "@finex/shared/dashboard/dashboard.metrics.js";
import {
  balanceRanges,
  balanceSummary,
  widgetCopy,
} from "@finex/shared/dashboard/dashboard.widgets.js";
import { eur } from "@finex/shared/planning/planning.metrics.js";
import { useState } from "react";
import { Link } from "react-router";
import type { DashboardWidgetProps } from "../dashboard.types.js";
import { dashboardHref } from "../dashboard.url.js";
import { WidgetShell } from "./WidgetShell.js";

/* El único panel oscuro: cuánto dinero hay y cómo ha llegado hasta ahí. El trazo
   va en SVG estirado y los puntos son botones, como en las gráficas de las
   páginas: cada uno dice su fecha y su saldo, también al teclado. */
export function BalanceWidget({ dashboard }: DashboardWidgetProps) {
  const [picked, setPicked] = useState<number | null>(null);
  const { filters } = dashboard;
  const chart = balanceChart(dashboard.balance, filters);
  const { points } = chart;
  const active = Math.min(picked ?? points.length - 1, points.length - 1);
  const tip = points[active];
  const stroke = { vectorEffect: "non-scaling-stroke" } as const;

  return (
    <WidgetShell
      widget="balance"
      to="/accounts"
      dark
      aside={filters.custom ? null : (
        <div
          role="group"
          aria-label="Periodo del gráfico"
          className="relative flex w-fit border border-ivory/20"
        >
          {balanceRanges.map(({ value, label }) => (
            <Link
              key={value}
              to={dashboardHref(filters, { range: value })}
              preventScrollReset
              aria-current={filters.range === value ? "true" : undefined}
              className={`flex min-h-9 items-center px-3.5 text-xs transition-[background-color,color] duration-500 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold ${filters.range === value ? "bg-ivory font-semibold text-primary" : "font-medium text-[#b5bdb8] hover:text-ivory"}`}
            >
              {label}
            </Link>
          ))}
        </div>
      )}
      {...balanceSummary(dashboard)}
    >
      {points.length === 0 ? (
        <p className="my-auto text-sm text-[#b5bdb8]">{widgetCopy.balance.empty}</p>
      ) : (
        <div className="mt-auto flex flex-col gap-2 pt-6">
          <ul className="flex flex-wrap gap-x-3.5 gap-y-1 text-xs text-[#b5bdb8]">
            <li className="flex items-center gap-1.5">
              <span aria-hidden="true" className="w-3.5 border-t-2 border-gold" />
              Saldo
            </li>
            <li className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="w-3.5 border-t border-dashed border-ivory/50"
              />
              Inicio del periodo
            </li>
          </ul>
          <div className="mt-3 flex gap-3">
            <div
              aria-hidden="true"
              className="relative h-[190px] w-14 shrink-0 font-mono text-[10px] text-[#8e9a96]"
            >
              {chart.ticks.map((tick) => (
                <span
                  key={tick.value}
                  className="absolute right-0 -translate-y-1/2 whitespace-nowrap"
                  style={{ top: `${tick.y}%` }}
                >
                  {compactEuro(tick.value)}
                </span>
              ))}
            </div>
            <div className="relative h-[190px] min-w-0 flex-1">
              <svg
                aria-hidden="true"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-0 h-full w-full overflow-visible"
              >
                <defs>
                  <linearGradient id="balance-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#ddbf8a" stopOpacity={0.24} />
                    <stop offset="1" stopColor="#ddbf8a" stopOpacity={0} />
                  </linearGradient>
                </defs>
                {chart.ticks.map((tick) => (
                  <path
                    key={tick.value}
                    d={`M0 ${tick.y} H100`}
                    stroke="rgba(241,233,218,0.1)"
                    strokeDasharray="2 6"
                    style={stroke}
                  />
                ))}
                <path
                  d={`M0 ${chart.initialY} H100`}
                  stroke="rgba(241,233,218,0.5)"
                  strokeDasharray="5 5"
                  style={stroke}
                />
                <path d={chart.area} fill="url(#balance-fill)" />
                <path
                  d={chart.line}
                  fill="none"
                  stroke="#ddbf8a"
                  strokeWidth={1.8}
                  strokeLinejoin="round"
                  style={stroke}
                />
              </svg>
              {points.map((point, index) => (
                <button
                  key={index}
                  type="button"
                  aria-label={`${point.label}: ${eur(point.value)}`}
                  aria-pressed={index === active}
                  onClick={() => setPicked(index)}
                  onMouseEnter={() => setPicked(index)}
                  onFocus={() => setPicked(index)}
                  className="group absolute inset-y-0 -translate-x-1/2 focus-visible:outline-none"
                  style={{ left: `${point.x}%`, width: `${chart.step}%` }}
                >
                  <span
                    className={`absolute left-1/2 size-2 -translate-x-1/2 -translate-y-1/2 group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-gold ${index === active ? "light-node fx-node" : ""}`}
                    style={{ top: `${point.y}%` }}
                  />
                </button>
              ))}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+12px)] whitespace-nowrap bg-ivory px-2.5 py-1.5 text-xs leading-snug text-primary"
                style={{
                  left: `${Math.max(12, Math.min(88, tip.x))}%`,
                  top: `${tip.y}%`,
                }}
              >
                <span className="block font-mono text-[10px] uppercase tracking-[0.12em] text-gold-ink">
                  {tip.label}
                </span>
                {eur(tip.value)}
              </div>
            </div>
          </div>
          <div
            aria-hidden="true"
            className="relative ml-[68px] h-4 font-mono text-[10px] uppercase tracking-[0.08em] text-[#8e9a96]"
          >
            {chart.axis.map((point, index, all) => (
              <span
                key={point.x}
                className={`absolute whitespace-nowrap ${index === 0 ? "" : index === all.length - 1 && point.x > 90 ? "-translate-x-full" : "-translate-x-1/2"}`}
                style={{ left: `${point.x}%` }}
              >
                {point.label}
              </span>
            ))}
          </div>
        </div>
      )}
    </WidgetShell>
  );
}
