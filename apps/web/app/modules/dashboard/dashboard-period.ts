import {
  defaultFilters,
  movementsHref,
  type MovementFilters,
} from "../movements/movements.filters.js";

/** Calendar boundaries in Europe/Madrid, independent of the server's local zone. */
export function madridMonth(now: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(now);
  return `${parts.find((part) => part.type === "year")!.value}-${parts.find((part) => part.type === "month")!.value}`;
}
export function monthStart(month: string, offset = 0) {
  const [year, number] = month.split("-").map(Number);
  const local = new Date(Date.UTC(year, number - 1 + offset, 1));
  // At Madrid midnight the UTC offset is always +01:00 or +02:00.
  const label = new Intl.DateTimeFormat("en", {
    timeZone: "Europe/Madrid",
    timeZoneName: "longOffset",
  })
    .formatToParts(local)
    .find((part) => part.type === "timeZoneName")!.value;
  const match = /GMT([+-])(\d{2}):(\d{2})/.exec(label)!;
  const minutes =
    (Number(match[2]) * 60 + Number(match[3])) * (match[1] === "+" ? 1 : -1);
  return new Date(local.getTime() - minutes * 60000);
}
export function monthLabel(month: string) {
  return new Intl.DateTimeFormat("es-ES", {
    month: "long",
    year: "numeric",
    timeZone: "Europe/Madrid",
  }).format(monthStart(month));
}
/** "2026-12" moved by `offset` months. */
export function shiftMonth(month: string, offset: number) {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number - 1 + offset, 1)).toISOString().slice(0, 7);
}
export const daysInMonth = (month: string) =>
  new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
/** Today in Europe/Madrid, `YYYY-MM-DD`. */
export const madridDate = (now: Date) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(now);
export function dashboardHref(
  filters: { month: string; range: string; accountId: string },
  updates: Record<string, string | null>,
) {
  const params = new URLSearchParams({
    month: filters.month,
    range: filters.range,
  });
  if (filters.accountId) params.set("accountId", filters.accountId);
  for (const [key, value] of Object.entries(updates))
    value === null ? params.delete(key) : params.set(key, value);
  return `/dashboard?${params}`;
}
/** Movements of the selected month. The page only knows "this month", so any other month opens the whole list. */
export const monthMovements = (
  month: string,
  now: string,
  changes: Partial<MovementFilters> = {},
) =>
  movementsHref(defaultFilters, {
    period: madridMonth(new Date(now)) === month ? "month" : "all",
    ...changes,
  });
