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

/* Clocks change at 01:00 UTC: at 00:00 UTC the hour Madrid shows is still the offset of its midnight. */
const midnight = (year: number, month: number, day: number) => {
  const utc = new Date(Date.UTC(year, month - 1, day));
  return new Date(utc.getTime() - Number(madridParts(utc).hour) * 3_600_000);
};
const numbers = (value: string) => value.split("-").map(Number) as [number, number, number];

/** The instant a month starts in Madrid, `offset` months away. */
export function monthStart(month: string, offset = 0) {
  const [year, number] = numbers(month);
  return midnight(year, number + offset, 1);
}
/** The instant a day (`YYYY-MM-DD`) starts in Madrid, `offset` days away. */
export function dayStart(date: string, offset = 0) {
  const [year, month, day] = numbers(date);
  return midnight(year, month, day + offset);
}
/** The instant the day of `date` ends in Madrid. */
export const dayEnd = (date: Date) => dayStart(madridDay(date), 1);

const utcDay = (date: string) => Date.parse(`${date.slice(0, 10)}T00:00:00Z`);
/** Calendar days between two dates, without hours or zones. */
export const daysBetween = (from: string, to: string) =>
  Math.round((utcDay(to) - utcDay(from)) / 86_400_000);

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
