import type { DashboardFilters } from "@finex/shared/dashboard/dashboard.types.js";
import { madridMonth } from "@finex/shared/dates.js";
import {
  defaultFilters,
  type MovementFilters,
} from "@finex/shared/movements/movements.filters.js";
import { movementsHref } from "../movements/movements.url.js";

export function dashboardHref(
  filters: DashboardFilters,
  updates: Partial<DashboardFilters>,
) {
  // Choosing a month leaves the period that was there.
  const next = { ...filters, ...(updates.month ? { period: null } : {}), ...updates };
  const { month, period, range, accountId } = next;
  const params = new URLSearchParams({ ...(period ? { period } : { month }), range });
  if (accountId) params.set("accountId", accountId);
  return `/dashboard?${params}`;
}
/** Movements of the selected period. The page only knows "this month", so any other one opens the whole list. */
export const periodMovements = (
  { month, custom }: DashboardFilters,
  now: string,
  changes: Partial<MovementFilters> = {},
) =>
  movementsHref(defaultFilters, {
    period: !custom && madridMonth(new Date(now)) === month ? "month" : "all",
    ...changes,
  });
