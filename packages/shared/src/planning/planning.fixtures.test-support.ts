import type {
  BudgetDto,
  BudgetHistory,
} from "../budgets/budgets.schema.js";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const money = (cents: number) => (cents / 100).toFixed(2);

/** Hoy en todas las pruebas: día 20 de un mes de 31. */
export const today = "2026-12-20";

export function budget(
  n: number,
  name: string,
  direction: BudgetDto["direction"],
  limit: number,
  current: number,
  extra: Partial<BudgetDto> = {},
): BudgetDto {
  const cap = direction === "spending";
  return {
    id: id(n),
    name,
    direction,
    limit: money(limit),
    period: cap ? "monthly" : null,
    period_anchor: "2026-01-01",
    month: "2026-12",
    period_start: cap ? "2026-12-01" : null,
    period_end: cap ? "2026-12-31" : null,
    current: money(current),
    pending: "0.00",
    remaining: money(Math.max(0, limit - current)),
    exceeded: money(Math.max(0, current - limit)),
    progress_percent: Math.floor((current * 10000) / limit) / 100,
    created_at: "2026-03-01T10:00:00.000Z",
    updated_at: "2026-03-01T10:00:00.000Z",
    ...extra,
  };
}

/** Un punto por mes consecutivo desde `first` (`YYYY-MM`), en céntimos. */
export function monthlyHistory(of: BudgetDto, first: string, amounts: number[]): BudgetHistory {
  const [year, month] = first.split("-").map(Number);
  return {
    id: of.id,
    granularity: "month",
    period_start: null,
    period_end: null,
    points: amounts.map((amount, index) => ({
      date: new Date(Date.UTC(year!, month! - 1 + index, 1)).toISOString().slice(0, 7),
      amount: money(amount),
    })),
    previous: [],
  };
}

/** Gastos por día de diciembre de 2026 y cierres de los meses anteriores, en céntimos. */
export function dailyHistory(
  of: BudgetDto,
  days: [day: number, amount: number][],
  previous: number[] = [],
): BudgetHistory {
  return {
    id: of.id,
    granularity: "day",
    period_start: of.period_start,
    period_end: of.period_end,
    points: days.map(([day, amount]) => ({
      date: `2026-12-${String(day).padStart(2, "0")}`,
      amount: money(amount),
    })),
    previous: previous.map((amount, index) => {
      const start = new Date(Date.UTC(2026, 11 - previous.length + index, 1));
      const end = new Date(Date.UTC(2026, 12 - previous.length + index, 0));
      return {
        start: start.toISOString().slice(0, 10),
        end: end.toISOString().slice(0, 10),
        amount: money(amount),
      };
    }),
  };
}

export const emergency = budget(1, "Fondo de emergencia", "saving", 1000000, 421000);
export const emergencyHistory = monthlyHistory(
  emergency,
  "2026-03",
  [30000, 40000, 35000, 50000, 42000, 38000, 62000, 45000, 39000, 40000],
);
export const laptop = budget(2, "Portátil nuevo", "saving", 150000, 150000);
export const laptopHistory = monthlyHistory(laptop, "2026-08", [25000, 30000, 30000, 35000, 30000]);
export const groceries = budget(3, "Supermercado", "spending", 42000, 31472);
export const groceriesHistory = dailyHistory(
  groceries,
  [[2, 6430], [5, 3812], [9, 7145], [12, 2280], [15, 5890], [18, 4675], [19, 1240]],
  [39800, 44100, 37600, 40200, 41500, 38900],
);
export const leisure = budget(4, "Ocio", "spending", 12000, 14139);
