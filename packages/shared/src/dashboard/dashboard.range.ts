import { daysBetween, daysInMonth, shiftMonth } from "../dates.js";
import { monthName } from "../sources/sources.metrics.js";
import type { DashboardFilters, DayRange } from "./dashboard.types.js";

/* The period of the summary: a shortcut or dates chosen by hand, from one day to a whole year. */

export const maxDays = 366;
export const rangeDays = ({ from, to }: DayRange) => daysBetween(from, to) + 1;

const isDay = (value: string) => {
  const date = new Date(`${value}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};

/** What is wrong with the dates, or nothing. */
export function rangeError(range: DayRange, today: string) {
  if (!isDay(range.from) || !isDay(range.to) || range.from < "1970-01-01") return "Elige las dos fechas.";
  if (range.from > range.to) return "La primera fecha tiene que ser anterior a la última.";
  if (range.to > today) return "El resumen llega como mucho hasta hoy.";
  if (rangeDays(range) > maxDays) return "Elige como mucho un año.";
  return null;
}

/** The days of a month so far: where choosing dates starts from. */
export function monthRange(month: string, today: string): DayRange {
  const last = `${month}-${daysInMonth(month)}`;
  return { from: `${month}-01`, to: last < today ? last : today };
}

const addDays = (day: string, days: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** One tap each. They are kept by name, so "last 7 days" is still the last seven tomorrow. */
export const periodPresets = [
  { value: "month", label: "Este mes" },
  { value: "last-month", label: "Mes pasado" },
  { value: "7d", label: "Últimos 7 días" },
  { value: "30d", label: "Últimos 30 días" },
  { value: "90d", label: "Últimos 90 días" },
  { value: "year", label: "Este año" },
  { value: "today", label: "Hoy" },
] as const;

/** Dates chosen by hand, in the same single text as a shortcut. */
export const datesPeriod = ({ from, to }: DayRange) => `${from}_${to}`;

/** The month and the dates a period stands for today, or nothing if it cannot be read. */
export function resolvePeriod(period: string, today: string): Pick<DashboardFilters, "month" | "custom"> | null {
  const month = today.slice(0, 7);
  const until = (from: string) => ({ month, custom: { from, to: today } });
  switch (period) {
    case "month": return { month, custom: null };
    case "last-month": return { month: shiftMonth(month, -1), custom: null };
    case "7d": return until(addDays(today, -6));
    case "30d": return until(addDays(today, -29));
    case "90d": return until(addDays(today, -89));
    case "year": return until(`${today.slice(0, 4)}-01-01`);
    case "today": return until(today);
  }
  const [from = "", to = ""] = period.split("_");
  const custom = { from, to };
  return period === datesPeriod(custom) && !rangeError(custom, today) ? { month: to.slice(0, 7), custom } : null;
}

/** The days a period covers, a month included. */
export const periodRange = ({ month, custom }: Pick<DashboardFilters, "month" | "custom">, today: string) =>
  custom ?? monthRange(month, today);

/** The cells of a month from Monday to Sunday; `null` before its first day. */
export function monthDays(month: string): (string | null)[] {
  const blanks = (new Date(`${month}-01T00:00:00Z`).getUTCDay() + 6) % 7;
  return [
    ...Array.from({ length: blanks }, () => null),
    ...Array.from({ length: daysInMonth(month) }, (_, day) => `${month}-${String(day + 1).padStart(2, "0")}`),
  ];
}
export const weekdays = ["L", "M", "X", "J", "V", "S", "D"] as const;

/** Days being marked in the calendar: without `to`, only the first one. */
export interface Picked {
  from: string;
  to: string | null;
}
/** The first tap starts over and the second one closes the range, in any order. */
export function pickDay({ from, to }: Picked, day: string): Picked {
  if (to !== null) return { from: day, to: null };
  return day < from ? { from: day, to: from } : { from, to: day };
}

/** A point per day; beyond a quarter there would be too many, so one per month. */
export const rangeInterval = (range: DayRange) => (rangeDays(range) > 92 ? "month" : "day");

const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat("es-ES", { ...options, timeZone: "UTC" });
  return (day: string) => formatter.format(new Date(`${day}T00:00:00Z`));
};
const short = format({ day: "numeric", month: "short" });
const long = format({ day: "numeric", month: "short", year: "numeric" });

/** "3 nov – 18 nov 2026" */
export function rangeLabel({ from, to }: DayRange) {
  if (from === to) return long(to);
  return `${from.slice(0, 4) === to.slice(0, 4) ? short(from) : long(from)} – ${long(to)}`;
}

/** What the picker says is chosen: the name of the shortcut or its dates. */
export const periodLabel = ({ period, custom }: DashboardFilters) =>
  custom && (periodPresets.find(({ value }) => value === period)?.label ?? rangeLabel(custom));

/** The period inside a sentence: "en octubre", "del 3 nov al 18 nov" or "el 3 nov". */
export function periodText({ month, custom }: Pick<DashboardFilters, "month" | "custom">) {
  if (!custom) return `en ${monthName(month)}`;
  const { from, to } = custom;
  if (from === to) return `el ${short(from)}`;
  const day = from.slice(0, 4) === to.slice(0, 4) ? short : long;
  return `del ${day(from)} al ${day(to)}`;
}
