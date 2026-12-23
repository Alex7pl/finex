/* Dates in Europe/Madrid, the zone of every account. Built on `formatToParts` and plain
   arithmetic: Hermes, the engine of the mobile app, lacks "longOffset" and orders some
   locales its own way. */

const madrid = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Madrid",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
});
const madridParts = (date: Date) =>
  Object.fromEntries(madrid.formatToParts(date).map((part) => [part.type, part.value]));

/** Day in Madrid, `YYYY-MM-DD`: what date fields use. */
export function madridDay(date: Date) {
  const { year, month, day } = madridParts(date);
  return `${year}-${month}-${day}`;
}
/** Month in Madrid, `YYYY-MM`. */
export const madridMonth = (date: Date) => madridDay(date).slice(0, 7);

/** The instant a month starts in Madrid, `offset` months away. */
export function monthStart(month: string, offset = 0) {
  const [year, number] = month.split("-").map(Number) as [number, number];
  const local = new Date(Date.UTC(year, number - 1 + offset, 1));
  // Clocks never change on the 1st: the hour Madrid shows at 00:00 UTC is its offset.
  return new Date(local.getTime() - Number(madridParts(local).hour) * 3_600_000);
}

const longMonthYear = new Intl.DateTimeFormat("es-ES", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
/** "diciembre de 2026" */
export const monthLabel = (month: string) => longMonthYear.format(new Date(`${month}-15T12:00:00Z`));

/** "2026-12" moved by `offset` months. */
export function shiftMonth(month: string, offset: number) {
  const [year, number] = month.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(year, number - 1 + offset, 1)).toISOString().slice(0, 7);
}
export const daysInMonth = (month: string) =>
  new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();

/** "20 dic", in Madrid. */
const dayAndMonth = new Intl.DateTimeFormat("es-ES", {
  day: "2-digit",
  month: "short",
  timeZone: "Europe/Madrid",
});
export const shortDate = (value: string) => dayAndMonth.format(new Date(value));
