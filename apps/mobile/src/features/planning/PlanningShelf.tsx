import { madridDay } from "@finex/shared/dates.js";
import { planningCopy, resetCopy, type PlanningDirection } from "@finex/shared/planning/planning.copy.js";
import { isFlagged, matchesStatus, planningSummary } from "@finex/shared/planning/planning.metrics.js";
import { useBudgets } from "@/data/queries";
import { budgetLook } from "@/features/plan/look";
import { planView } from "@/features/plan/plan";
import { Shelf } from "@/features/plan/Shelf";
import { ShelfPage, Total } from "@/features/plan/ShelfPage";
import { Button } from "@/ui/Button";
import { Loading } from "@/ui/Loading";
import { openSheet } from "@/ui/sheets";
import { PlanningSheet } from "./PlanningSheet";
import { ResetPlanningSheet } from "./ResetPlanningSheet";

/** Budgets (`spending`) or goals (`saving`). */
export function PlanningShelf({ direction }: { direction: PlanningDirection }) {
  const copy = planningCopy[direction];
  const { status } = planView.use();
  const budgets = useBudgets();
  if (!budgets.data) return <ShelfPage copy={copy}><Loading of={[budgets]} /></ShelfPage>;

  const today = madridDay(new Date());
  const items = budgets.data.items.filter((budget) => budget.direction === direction);
  const flagged = items.filter(isFlagged).length;
  return (
    <ShelfPage copy={copy} eyebrow={`${items.length} ${items.length === 1 ? copy.one : copy.many}`}>
      <Total label={copy.total} {...planningSummary(items)} />
      <Shelf
        copy={copy}
        counts={{ all: items.length, a: items.length - flagged, b: flagged }}
        items={items.filter(matchesStatus(status)).map((budget) => ({ id: budget.id, look: budgetLook(budget, today) }))}
        onAdd={() => openSheet(<PlanningSheet direction={direction} />)}
      />
      {direction === "spending" && items.some((budget) => budget.period) ? (
        <Button
          kind="quiet"
          icon="ArrowCounterClockwise"
          label={resetCopy.all}
          onPress={() => openSheet(<ResetPlanningSheet />)}
          style={{ marginTop: 14, alignSelf: "center" }}
        />
      ) : null}
    </ShelfPage>
  );
}
