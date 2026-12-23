import { cashFlowSummary } from "@finex/shared/dashboard/dashboard.widgets.js";
import { formatMoney } from "@finex/shared/money.js";
import type { DashboardWidgetProps } from "../dashboard.types.js";
import { monthMovements } from "../dashboard.url.js";
import { WidgetEmpty, WidgetShell } from "./WidgetShell.js";

const BAR = 72;
const height = (size: number) => Math.round(size * BAR);

export function CashFlowWidget({ dashboard }: DashboardWidgetProps) {
  const { monthly, filters, now } = dashboard;
  const { split, bars, barsTitle, note, ...figures } = cashFlowSummary(dashboard);
  const lowest = Math.max(0, ...bars.filter((bar) => bar.amount < 0).map((bar) => height(bar.size)));
  return (
    <WidgetShell widget="cash-flow" to={monthMovements(filters.month, now)} {...figures}>
      {split ? (
        <div className="flex flex-col gap-1.5">
          <div
            role="img"
            aria-label={`${formatMoney(monthly.income)} de ingresos y ${formatMoney(monthly.expenses)} de gastos`}
            className="flex h-2 gap-0.5 bg-stone-line"
          >
            <div className="bg-terracotta" style={{ flexGrow: split.expenses }} />
            <div className="bg-petrol" style={{ flexGrow: split.left }} />
          </div>
          <p className="text-xs text-ink-muted">{split.text}</p>
        </div>
      ) : (
        <WidgetEmpty widget="cash-flow" />
      )}
      {bars.length > 1 ? (
        <>
          <h3 className="mt-4 text-xs font-normal text-ink-muted">
            {barsTitle}
          </h3>
          <div
            role="img"
            aria-label={bars.map((bar) => `${bar.label} ${bar.text}`).join(", ")}
            className="mt-2 flex gap-2"
          >
            {bars.map((bar) => (
              <div key={bar.month} className="flex min-w-0 flex-1 flex-col">
                <div
                  className="flex flex-col justify-end gap-1 border-b border-stone-strong"
                  style={{ height: BAR + 20 }}
                >
                  {bar.amount >= 0 ? (
                    <>
                      <span className="whitespace-nowrap text-center text-[11px] tabular-nums text-ink-muted">
                        {bar.text}
                      </span>
                      <div
                        className={bar.current ? "bg-gold-deep" : "bg-stone-strong"}
                        style={{ height: height(bar.size) }}
                      />
                    </>
                  ) : null}
                </div>
                {lowest ? (
                  <div className="flex flex-col gap-1" style={{ height: lowest + 20 }}>
                    {bar.amount < 0 ? (
                      <>
                        <div className="bg-terracotta" style={{ height: height(bar.size) }} />
                        <span className="whitespace-nowrap text-center text-[11px] tabular-nums text-terracotta-deep">
                          {bar.text}
                        </span>
                      </>
                    ) : null}
                  </div>
                ) : null}
                <span className="pt-1 text-center font-mono text-[10px] uppercase leading-4 tracking-[0.06em] text-ink-muted">
                  {bar.label}
                </span>
              </div>
            ))}
          </div>
        </>
      ) : null}
      <p className="mt-auto pt-3 text-xs text-ink-muted">{note}</p>
    </WidgetShell>
  );
}
