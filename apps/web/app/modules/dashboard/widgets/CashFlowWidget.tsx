import { eur, euros } from "../../planning/planning.metrics.js";
import { monthName } from "../../sources/sources.metrics.js";
import type { DashboardWidgetProps } from "../dashboard.types.js";
import { cents, formatMoney } from "../dashboard-money.js";
import { monthMovements } from "../dashboard-period.js";
import { WidgetEmpty, WidgetShell } from "./WidgetShell.js";

const shortMonth = new Intl.DateTimeFormat("es-ES", { month: "short", timeZone: "UTC" });
const BAR = 72;

export function CashFlowWidget({
  dashboard: { monthly, months, filters, now },
}: DashboardWidgetProps) {
  const income = Number(cents(monthly.income));
  const expenses = Number(cents(monthly.expenses));
  const net = income - expenses;
  const name = monthName(filters.month);
  // Cambio de saldo de cada mes: con todas las cuentas es ingresos menos gastos, porque las transferencias se anulan.
  const bars = months.history.slice(-6).map((point) => ({
    month: point.date.slice(0, 7),
    label: shortMonth.format(new Date(`${point.date.slice(0, 7)}-15T12:00:00Z`)),
    amount: Number(cents(point.change)),
  }));
  const previous = bars.at(-2);
  const tallest = Math.max(1, ...bars.map((bar) => Math.abs(bar.amount)));
  const height = (amount: number) => Math.round((Math.abs(amount) / tallest) * BAR);
  const lowest = Math.max(0, ...bars.filter((bar) => bar.amount < 0).map((bar) => height(bar.amount)));
  const spent = income > 0 ? Math.round((expenses / income) * 1000) / 10 : null;
  return (
    <WidgetShell
      id="balance-mes"
      title="Balance del mes"
      to={monthMovements(filters.month, now)}
      door="Ver movimientos"
      label={`Neto de ${name}`}
      big={`${net > 0 ? "+" : ""}${eur(net)}`}
      line={
        previous
          ? `${eur(Math.abs(net - previous.amount))} ${net >= previous.amount ? "más" : "menos"} que en ${monthName(previous.month)}`
          : undefined
      }
      alert={net < 0}
      stats={[
        { label: "Ingresos", value: formatMoney(monthly.income) },
        { label: "Gastos", value: formatMoney(monthly.expenses) },
      ]}
    >
      {income === 0 && expenses === 0 ? (
        <WidgetEmpty>Sin ingresos ni gastos completados en este periodo.</WidgetEmpty>
      ) : (
        <div className="flex flex-col gap-1.5">
          <div
            role="img"
            aria-label={`${formatMoney(monthly.income)} de ingresos y ${formatMoney(monthly.expenses)} de gastos`}
            className="flex h-2 gap-0.5 bg-stone-line"
          >
            <div className="bg-terracotta" style={{ flexGrow: expenses }} />
            <div className="bg-petrol" style={{ flexGrow: Math.max(0, net) }} />
          </div>
          <p className="text-xs text-ink-muted">
            {spent === null
              ? "Gastos sin ingresos en este periodo"
              : `${spent.toLocaleString("es-ES")} % de los ingresos gastado`}
          </p>
        </div>
      )}
      {bars.length > 1 ? (
        <>
          <h3 className="mt-4 text-xs font-normal text-ink-muted">
            Neto de los últimos {bars.length === 6 ? "seis" : bars.length} meses
          </h3>
          <div
            role="img"
            aria-label={bars.map((bar) => `${bar.label} ${euros(bar.amount)}`).join(", ")}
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
                        {euros(bar.amount)}
                      </span>
                      <div
                        className={bar.month === filters.month ? "bg-gold-deep" : "bg-stone-strong"}
                        style={{ height: height(bar.amount) }}
                      />
                    </>
                  ) : null}
                </div>
                {lowest ? (
                  <div className="flex flex-col gap-1" style={{ height: lowest + 20 }}>
                    {bar.amount < 0 ? (
                      <>
                        <div className="bg-terracotta" style={{ height: height(bar.amount) }} />
                        <span className="whitespace-nowrap text-center text-[11px] tabular-nums text-terracotta-deep">
                          {euros(bar.amount)}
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
      <p className="mt-auto pt-3 text-xs text-ink-muted">
        Solo movimientos completados. Transferencias excluidas.
      </p>
    </WidgetShell>
  );
}
