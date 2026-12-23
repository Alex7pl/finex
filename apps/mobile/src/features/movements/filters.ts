import { parseAmountInput } from "@finex/shared/accounts/accounts.form.js";
import { defaultFilters, type MovementFilters } from "@finex/shared/movements/movements.filters.js";
import { router } from "expo-router";
import { createStore } from "@/store";
import { closeSheets } from "@/ui/sheets";

/** What the Movements tab is showing. `min` and `max` are kept as they are typed. */
export const movementFilters = createStore<MovementFilters>(defaultFilters);

/** Grows when the list has to start over from its first row. */
export const listView = createStore(0);

export const changeFilters = (changes: Partial<MovementFilters>) =>
  movementFilters.set({ ...movementFilters.get(), ...changes });

/** Leaves the period: there is always one. */
export const clearFilters = () => movementFilters.set({ ...defaultFilters, period: movementFilters.get().period });

/** The filters as the API and the tokens expect them, without half-written amounts. */
export const applied = (filters: MovementFilters): MovementFilters => ({
  ...filters,
  min: parseAmountInput(filters.min) ?? "",
  max: parseAmountInput(filters.max) ?? "",
});

/** How many are set in the filters sheet. */
export const filterCount = (filters: MovementFilters) =>
  filters.accounts.length +
  [filters.budget, filters.category, filters.state, filters.min, filters.max, filters.sort === "amount"].filter(Boolean).length;

/** Goes to the Movements tab showing only what these filters say. */
export function openMovements(filters: Partial<MovementFilters>) {
  movementFilters.set({ ...defaultFilters, ...filters });
  listView.set(listView.get() + 1);
  closeSheets();
  router.navigate("/movements");
}
