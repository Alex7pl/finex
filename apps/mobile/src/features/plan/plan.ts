import { planningCopy } from "@finex/shared/planning/planning.copy.js";
import type { ShelfStatus } from "@finex/shared/planning/planning.metrics.js";
import { sourcesCopy } from "@finex/shared/sources/sources.copy.js";
import { router } from "expo-router";
import { useRef } from "react";
import { openTab } from "@/features/navigation/openTab";
import { createStore } from "@/store";

/** The four pages of the web that share the Plan tab. */
export const planPages = [planningCopy.spending, planningCopy.saving, sourcesCopy.income, sourcesCopy.debt] as const;
export type PlanSection = (typeof planPages)[number]["section"];

export const firstPlanView: { section: PlanSection; status: ShelfStatus } = { section: "budgets", status: "all" };
/** What the Plan tab is showing. */
export const planView = createStore(firstPlanView);

export const showSection = (section: PlanSection) => planView.set({ section, status: "all" });

export function openPlan(section: PlanSection) {
  showSection(section);
  openTab("/plan");
}

export const openPlanItem = (section: PlanSection, id: string) =>
  router.push({ pathname: "/plan/[section]/[id]", params: { section, id } });

/** The item with this id. Once deleted, the page keeps showing it while it goes away. */
export function useItem<T extends { id: string }>(items: readonly T[] | undefined, id: string) {
  const found = items?.find((item) => item.id === id);
  const last = useRef(found);
  if (found) last.current = found;
  return last.current;
}
