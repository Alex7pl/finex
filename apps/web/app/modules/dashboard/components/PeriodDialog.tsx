import {
  datesPeriod,
  monthDays,
  periodPresets,
  periodRange,
  pickDay,
  rangeError,
  rangeLabel,
  resolvePeriod,
  weekdays,
  type Picked,
} from "@finex/shared/dashboard/dashboard.range.js";
import type { DashboardFilters } from "@finex/shared/dashboard/dashboard.types.js";
import { monthLabel, shiftMonth } from "@finex/shared/dates.js";
import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Link } from "react-router";
import { FormError } from "../../accounts/components/AccountDialogs.js";
import { dashboardHref } from "../dashboard.url.js";
import { DashboardDialog } from "./DashboardDialog.js";

const focus =
  "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold-deep";
const arrow = `grid size-11 place-items-center text-ink-muted transition-colors duration-500 hover:text-ink disabled:opacity-30 ${focus}`;
const longDay = new Intl.DateTimeFormat("es-ES", { dateStyle: "full", timeZone: "UTC" });

/** El periodo del resumen: un atajo, que se aplica al momento, o días marcados en el calendario. */
export function PeriodDialog({
  filters,
  today,
  onClose,
}: {
  filters: DashboardFilters;
  today: string;
  onClose: () => void;
}) {
  const [picked, setPicked] = useState<Picked>(() => periodRange(filters, today));
  const [month, setMonth] = useState((picked.to ?? picked.from).slice(0, 7));
  const { from } = picked;
  const range = { from, to: picked.to ?? from };
  const error = rangeError(range, today);
  const isThisMonth = !filters.custom && filters.month === today.slice(0, 7);
  const current = filters.period ?? (isThisMonth ? "month" : null);

  return (
    <DashboardDialog title="¿Qué fechas quieres ver?" onClose={onClose} wide>
      <div className="grid gap-7 sm:grid-cols-[220px_1fr]">
        <ul
          aria-label="Periodos habituales"
          className="grid grid-cols-2 content-start gap-1.5 sm:grid-cols-1"
        >
          {periodPresets.map(({ value, label }) => {
            const on = value === current;
            return (
              <li key={value}>
                <Link
                  to={dashboardHref(filters, { period: value })}
                  preventScrollReset
                  onClick={onClose}
                  aria-current={on ? "true" : undefined}
                  className={`flex min-h-12 flex-col justify-center border px-3.5 py-1.5 transition-colors duration-500 ${focus} ${on ? "border-primary bg-primary text-primary-foreground" : "border-stone-line hover:bg-[#efe6d4]"}`}
                >
                  <span className="text-sm font-medium">{label}</span>
                  <span className={`hidden text-[11px] sm:block ${on ? "opacity-75" : "text-ink-muted"}`}>
                    {rangeLabel(periodRange(resolvePeriod(value, today)!, today))}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>

        <section aria-label="Calendario" className="flex min-w-0 flex-col gap-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              aria-label="Mes anterior"
              onClick={() => setMonth(shiftMonth(month, -1))}
              className={arrow}
            >
              <CaretLeftIcon size={16} aria-hidden="true" />
            </button>
            <h3 aria-live="polite" className="text-sm font-semibold first-letter:uppercase">
              {monthLabel(month)}
            </h3>
            <button
              type="button"
              aria-label="Mes siguiente"
              disabled={month >= today.slice(0, 7)}
              onClick={() => setMonth(shiftMonth(month, 1))}
              className={arrow}
            >
              <CaretRightIcon size={16} aria-hidden="true" />
            </button>
          </div>
          {/* Seis semanas de alto siempre: el botón no se mueve al cambiar de mes. */}
          <div className="grid min-h-[300px] grid-cols-7 content-start gap-y-1 text-center">
            {weekdays.map((day) => (
              <span key={day} aria-hidden="true" className="pb-1 font-mono text-[11px] text-ink-muted">
                {day}
              </span>
            ))}
            {monthDays(month).map((day, index) => {
              if (!day) return <span key={index} />;
              const end = day === range.from || day === range.to;
              const inside = day > range.from && day < range.to;
              return (
                <button
                  key={day}
                  type="button"
                  disabled={day > today}
                  aria-label={longDay.format(new Date(`${day}T00:00:00Z`))}
                  aria-pressed={end || inside}
                  aria-current={day === today ? "date" : undefined}
                  onClick={() => setPicked(pickDay(picked, day))}
                  className={`min-h-11 text-sm tabular-nums transition-colors duration-200 disabled:opacity-30 ${focus} ${end ? "bg-primary font-semibold text-primary-foreground" : inside ? "bg-parchment" : "enabled:hover:bg-[#efe6d4]"} ${day === today && !end ? "font-semibold text-gold-ink underline underline-offset-4" : ""}`}
                >
                  {Number(day.slice(8))}
                </button>
              );
            })}
          </div>
          <p role="status" className="text-[13px] text-ink-muted">
            {picked.to === null
              ? "Ahora marca el último día, o déjalo en uno solo."
              : "Marca el primer día y el último."}
          </p>
          <FormError message={error} />
          {error ? null : (
            <Link
              to={dashboardHref(filters, { period: datesPeriod(range) })}
              preventScrollReset
              onClick={onClose}
              className="action-primary flex min-h-11 items-center justify-center rounded-control px-5 text-sm font-semibold"
            >
              Ver {rangeLabel(range)}
            </Link>
          )}
        </section>
      </div>
    </DashboardDialog>
  );
}
