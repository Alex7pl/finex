import type { HistoryBalance } from "../accounts/accounts.schema.js";
import type { SourceDto } from "../ledger/ledger.schema.js";
import { daysInMonth } from "../dates.js";
import { cents } from "../money.js";

/* Lo que el resumen calcula por su cuenta. Las cifras de cada sección salen de
   las funciones de su página (planning.metrics, sources.metrics), no de aquí. */

const toCents = (value: string) => Number(cents(value));

/** Eje de números redondos que cubre de `min` a `max`, en céntimos. */
export function chartScale(min: number, max: number) {
  if (min === max) {
    // Una línea plana también necesita una franja donde dibujarse.
    const pad = Math.max(Math.abs(min) * 0.05, 100);
    min -= pad;
    max += pad;
  }
  const rough = (max - min) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  // Las etiquetas van en euros enteros: con un paso menor se repetirían.
  const step = Math.max(100, [1, 2, 5, 10].map((m) => m * power).find((s) => s >= rough)!);
  const low = Math.floor(min / step) * step;
  const high = Math.ceil(max / step) * step;
  const ticks = Array.from(
    { length: Math.round((high - low) / step) + 1 },
    (_, index) => low + index * step,
  );
  return { low, high, ticks };
}

/** "14,5 mil €" o "850 €", para los ejes. */
export function compactEuro(value: number) {
  const euros = value / 100;
  return Math.abs(euros) >= 1000
    ? `${(euros / 1000).toLocaleString("es-ES", { maximumFractionDigits: 2 })} mil €`
    : `${euros.toLocaleString("es-ES", { maximumFractionDigits: 0 })} €`;
}

/** Las categorías que más pesan, con su parte del total; el resto, sumado. */
export function categoryRanking(
  entries: HistoryBalance["expenses_by_category"],
  limit = 4,
) {
  const total = entries.reduce((sum, entry) => sum + toCents(entry.amount), 0);
  const rows = entries.map((entry) => {
    const amount = toCents(entry.amount);
    return {
      ...entry,
      cents: amount,
      share: total ? Math.round((amount / total) * 1000) / 10 : 0,
    };
  });
  const rest = rows.slice(limit);
  return {
    rows: rows.slice(0, limit),
    rest: rest.length
      ? { count: rest.length, cents: rest.reduce((sum, row) => sum + row.cents, 0) }
      : null,
    uncategorized: rows.find((row) => row.category_id === null)?.cents ?? 0,
  };
}

/** Lo que queda por pagar entre todas las deudas, en céntimos: el total de la página de Deudas. */
export const owedTotal = (debts: readonly SourceDto[]) =>
  debts.reduce(
    (sum, debt) =>
      sum + Math.max(0, debt.remaining_amount === null ? 0 : toCents(debt.remaining_amount)),
    0,
  );

/** Días que lleva el mes: hasta hoy si está en curso, todos si ya pasó. */
export const elapsedDays = (month: string, today: string) =>
  today.slice(0, 7) === month ? Number(today.slice(8, 10)) : daysInMonth(month);
