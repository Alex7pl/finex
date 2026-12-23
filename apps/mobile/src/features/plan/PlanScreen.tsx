import { PlanningShelf } from "@/features/planning/PlanningShelf";
import { SourcesShelf } from "@/features/sources/SourcesShelf";
import { planView } from "./plan";

/** Each section starts from its top. */
export function PlanScreen() {
  const { section } = planView.use();
  if (section === "budgets") return <PlanningShelf key={section} direction="spending" />;
  if (section === "goals") return <PlanningShelf key={section} direction="saving" />;
  return <SourcesShelf key={section} kind={section === "incomes" ? "income" : "debt"} />;
}
