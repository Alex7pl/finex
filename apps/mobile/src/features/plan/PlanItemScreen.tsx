import { useLocalSearchParams } from "expo-router";
import { PlanningItem } from "@/features/planning/PlanningItem";
import { SourceItem } from "@/features/sources/SourceItem";
import type { PlanSection } from "./plan";

export function PlanItemScreen() {
  const { section, id } = useLocalSearchParams<{ section: PlanSection; id: string }>();
  if (section === "incomes") return <SourceItem kind="income" id={id} />;
  if (section === "debts") return <SourceItem kind="debt" id={id} />;
  return <PlanningItem id={id} />;
}
