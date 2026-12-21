import { useState } from "react";
import { Link } from "react-router";
import { eur } from "../../planning/planning.metrics.js";
import type { DashboardWidgetProps } from "../dashboard.types.js";
import { cents, formatMoney } from "../dashboard-money.js";
import { dashboardHref, daysInMonth } from "../dashboard-period.js";
import { chartScale, compactEuro, owedTotal } from "../dashboard.metrics.js";
import { WidgetShell } from "./WidgetShell.js";

const ranges = [
  ["week", "Semana"],
  ["month", "Mes"],
  ["year", "Año"],
] as const;
const format = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("es-ES", { ...options, timeZone: "UTC" });
const dayLabel = format({ day: "numeric", month: "short" });
const monthLabel = format({ month: "short", year: "numeric" });

/* El único panel oscuro: cuánto dinero hay y cómo ha llegado hasta ahí. El trazo
   va en SVG estirado y los puntos son botones, como en las gráficas de las
   páginas: cada uno dice su fecha y su saldo, también al teclado. */
export function BalanceWidget({
  dashboard: { balance, accounts, debts, filters },
}: DashboardWidgetProps) {
  const [picked, setPicked] = useState<number | null>(null);
  const { range, month } = filters;
  const total = Number(cents(balance.total_balance));
  const initial = Number(cents(balance.initial_balance));
  const account = accounts.find((item) => item.id === filters.accountId);
  const owed = owedTotal(debts);
  const points = balance.history.map((point, index) => ({
    // El mes se dibuja entero: los días que faltan quedan en blanco.
    x: range === "month" ? Number(point.date.slice(8, 10)) - 1 : index,
    value: Number(cents(point.acumulated_balance)),
    label: (range === "year" ? monthLabel : dayLabel).format(
      new Date(`${point.date.slice(0, 10)}T12:00:00Z`),
    ),
  }));
  const domain = Math.max(
    1,
    range === "month" ? daysInMonth(month) - 1 : points.length - 1,
  );
  const values = [initial, ...points.map((point) => point.value)];
  const scale = chartScale(Math.min(...values), Math.max(...values));
  const round = (value: number) => Math.round(value * 100) / 100;
  const sx = (x: number) => round((x / domain) * 100);
  const sy = (value: number) =>
    round(100 - ((value - scale.low) / (scale.high - scale.low)) * 100);
  const line = points
    .map((point, index) => `${index ? "L" : "M"}${sx(point.x)} ${sy(point.value)}`)
    .join(" ");
  const active = Math.min(picked ?? points.length - 1, points.length - 1);
  const tip = points[active];
  const stroke = { vectorEffect: "non-scaling-stroke" } as const;
  const axis = [points[0], points[Math.floor((points.length - 1) / 2)], points.at(-1)];

  return (
    <WidgetShell
      id="dinero"
      title="Dinero disponible"
      to="/accounts"
      dark
      aside={
        <div
          role="group"
          aria-label="Periodo del gráfico"
          className="relative flex w-fit border border-ivory/20"
        >
          {ranges.map(([item, label]) => (
            <Link
              key={item}
              to={dashboardHref(filters, { range: item })}
              preventScrollReset
              aria-current={range === item ? "true" : undefined}
              className={`flex min-h-9 items-center px-3.5 text-xs transition-[background-color,color] duration-500 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold ${range === item ? "bg-ivory font-semibold text-primary" : "font-medium text-[#b5bdb8] hover:text-ivory"}`}
            >
              {label}
            </Link>
          ))}
        </div>
      }
      label={account ? `En ${account.name}` : "Entre todas tus cuentas"}
      big={formatMoney(balance.total_balance)}
      line={`${total > initial ? "+" : ""}${eur(total - initial)} desde el inicio del periodo`}
      stats={
        // Las deudas no son de una cuenta: con una elegida, el patrimonio no se puede decir.
        account
          ? undefined
          : [
              { label: "Debes", value: eur(owed) },
              { label: "Patrimonio neto", value: eur(total - owed) },
            ]
      }
    >
      {points.length === 0 ? (
        <p className="my-auto text-sm text-[#b5bdb8]">
          Aún no hay saldo que dibujar en este periodo.
        </p>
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
              {scale.ticks.map((tick) => (
                <span
                  key={tick}
                  className="absolute right-0 -translate-y-1/2 whitespace-nowrap"
                  style={{ top: `${sy(tick)}%` }}
                >
                  {compactEuro(tick)}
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
                {scale.ticks.map((tick) => (
                  <path
                    key={tick}
                    d={`M0 ${sy(tick)} H100`}
                    stroke="rgba(241,233,218,0.1)"
                    strokeDasharray="2 6"
                    style={stroke}
                  />
                ))}
                <path
                  d={`M0 ${sy(initial)} H100`}
                  stroke="rgba(241,233,218,0.5)"
                  strokeDasharray="5 5"
                  style={stroke}
                />
                <path
                  d={`${line} V100 H${sx(points[0].x)} Z`}
                  fill="url(#balance-fill)"
                />
                <path
                  d={line}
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
                  style={{ left: `${sx(point.x)}%`, width: `${100 / domain}%` }}
                >
                  <span
                    className={`absolute left-1/2 size-2 -translate-x-1/2 -translate-y-1/2 group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-gold ${index === active ? "light-node fx-node" : ""}`}
                    style={{ top: `${sy(point.value)}%` }}
                  />
                </button>
              ))}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+12px)] whitespace-nowrap bg-ivory px-2.5 py-1.5 text-xs leading-snug text-primary"
                style={{
                  left: `${Math.max(12, Math.min(88, sx(tip.x)))}%`,
                  top: `${sy(tip.value)}%`,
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
            {[...new Set(axis)].map((point, index, all) => (
              <span
                key={point!.x}
                className={`absolute whitespace-nowrap ${index === 0 ? "" : index === all.length - 1 && sx(point!.x) > 90 ? "-translate-x-full" : "-translate-x-1/2"}`}
                style={{ left: `${sx(point!.x)}%` }}
              >
                {point!.label}
              </span>
            ))}
          </div>
        </div>
      )}
    </WidgetShell>
  );
}
