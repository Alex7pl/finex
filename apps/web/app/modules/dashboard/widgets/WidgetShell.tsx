import type { DashboardWidgetId } from "@finex/shared/dashboard/dashboard-layout.js";
import { widgetCopy } from "@finex/shared/dashboard/dashboard.widgets.js";
import { ArrowRightIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { cn } from "@/lib/utils";

/* La anatomía de todos los widgets, en cuatro zonas: título y puerta, la cifra
   con su frase, dos cifras de apoyo y las piezas. Son cuatro filas de la rejilla
   del resumen (subgrid), así que caen a la misma altura en los widgets vecinos.
   El enlace del título cubre el widget entero; filas y controles van por encima. */
export function WidgetShell({
  widget,
  to,
  aside,
  label,
  big,
  figure,
  line,
  alert = false,
  stats,
  dark = false,
  className,
  bodyClassName,
  children,
}: {
  widget: DashboardWidgetId;
  /** La página de la sección. */
  to: string;
  /** Un control en lugar de la puerta, a la derecha del título. */
  aside?: ReactNode;
  label?: string;
  big?: ReactNode;
  /** En lugar de la cifra grande. */
  figure?: ReactNode;
  /** El estado, dicho con palabras. */
  line?: ReactNode;
  alert?: boolean;
  stats?: readonly { label: string; value: string }[];
  /** El panel del dinero disponible: el único oscuro. */
  dark?: boolean;
  className?: string;
  bodyClassName?: string;
  children?: ReactNode;
}) {
  const { title, door } = widgetCopy[widget];
  const muted = dark ? "text-[#b5bdb8]" : "text-ink-muted";
  return (
    <section
      id={widget}
      aria-labelledby={`${widget}-title`}
      className={cn(
        "relative row-span-4 grid h-full grid-rows-subgrid gap-y-0 p-7 transition-colors duration-500",
        dark
          ? "bg-petrol-deep bg-[radial-gradient(ellipse_60%_70%_at_85%_0%,rgba(221,191,138,0.16),rgba(221,191,138,0)_70%)] text-ivory"
          : "bg-ivory-soft has-[h2_a:hover]:bg-[#f6f0e4]",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 pb-4">
        <h2 id={`${widget}-title`} className="text-[15px] font-semibold">
          <Link
            to={to}
            className={`after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-4 ${dark ? "focus-visible:after:outline-gold" : "focus-visible:after:outline-gold-deep"}`}
          >
            {title}
          </Link>
        </h2>
        {aside ??
          (door ? (
            <span
              aria-hidden="true"
              className={`flex items-center gap-1.5 whitespace-nowrap text-xs font-medium ${muted}`}
            >
              {door}
              <ArrowRightIcon size={14} />
            </span>
          ) : null)}
      </div>
      <div className="flex min-w-0 flex-col gap-1 self-end">
        {label ? <p className={`text-xs ${muted}`}>{label}</p> : null}
        {figure ??
          (big === undefined ? null : (
            <p
              className={`font-serif leading-none tabular-nums ${dark ? "text-[52px] tracking-[-0.02em] sm:text-[72px]" : "text-[42px] tracking-[-0.012em]"}`}
            >
              {big}
            </p>
          ))}
        {line ? (
          <p
            className={
              dark
                ? "text-sm text-[#d9d2c0]"
                : `text-xs font-medium ${alert ? "text-terracotta-deep" : "text-petrol"}`
            }
          >
            {line}
          </p>
        ) : null}
      </div>
      {stats ? (
        <dl
          className={`mt-4 flex flex-wrap gap-x-7 gap-y-1 self-start border-t pt-3.5 ${dark ? "border-ivory/15" : "border-stone-line"}`}
        >
          {stats.map((stat) => (
            <div key={stat.label}>
              <dt className={`text-xs ${muted}`}>{stat.label}</dt>
              <dd className="font-serif text-[22px] font-medium leading-tight tabular-nums">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      <div
        className={cn(
          "mt-3 flex min-w-0 flex-col",
          stats ? null : "row-span-2",
          bodyClassName,
        )}
      >
        {children}
      </div>
    </section>
  );
}

/* La fila de todos los widgets: orbe o arco, nombre y frase, cifra a la derecha.
   Lleva a ese elemento en su página. */
export function WidgetRow({
  to,
  mark,
  name,
  line,
  tone = "ok",
  big,
  sub,
  danger = false,
}: {
  to: string;
  mark: ReactNode;
  name: string;
  line?: string;
  tone?: "ok" | "alert" | "muted";
  big: string;
  sub?: string;
  danger?: boolean;
}) {
  const lineColor = {
    ok: "font-medium text-petrol",
    alert: "font-medium text-terracotta-deep",
    muted: "text-ink-muted",
  }[tone];
  return (
    <li className="border-b border-stone-line last:border-0">
      <Link
        to={to}
        className="relative -mx-2 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-2 py-2.5 transition-colors duration-500 hover:bg-[#efe6d4] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold-deep"
      >
        {mark}
        <span className="flex min-w-0 flex-col gap-px">
          <span className="text-[13px] font-semibold [overflow-wrap:anywhere]">
            {name}
          </span>
          {line ? <span className={`text-xs ${lineColor}`}>{line}</span> : null}
        </span>
        <span className="flex flex-col text-right">
          <strong
            className={`whitespace-nowrap font-serif text-[21px] font-medium leading-[1.15] tabular-nums ${danger ? "text-danger" : ""}`}
          >
            {big}
          </strong>
          {sub ? (
            <span className="whitespace-nowrap text-[11px] text-ink-muted">
              {sub}
            </span>
          ) : null}
        </span>
      </Link>
    </li>
  );
}

/* Hasta `limit` filas; si hay más, dice cuántas. */
export function WidgetRows<T>({
  items,
  limit = 3,
  children,
}: {
  items: readonly T[];
  limit?: number;
  children: (item: T) => ReactNode;
}) {
  return (
    <>
      <ul className="border-t border-stone-line">
        {items.slice(0, limit).map(children)}
      </ul>
      {items.length > limit ? (
        <p className="mt-auto pt-3 text-xs text-petrol">
          y {items.length - limit} más
        </p>
      ) : null}
    </>
  );
}

export const WidgetEmpty = ({ widget }: { widget: DashboardWidgetId }) => (
  <p className="my-auto text-sm text-ink-muted">{widgetCopy[widget].empty}</p>
);
