import { madridMonth } from "@finex/shared/dates.js";
import {
  defaultFilters,
  type MovementFilters,
} from "@finex/shared/movements/movements.filters.js";
import { movementsHref } from "../movements/movements.url.js";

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
