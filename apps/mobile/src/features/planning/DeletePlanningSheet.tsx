import type { BudgetDto } from "@finex/shared/budgets/budgets.schema.js";
import { planningCommands } from "@finex/shared/planning/planning.commands.js";
import { planningCopy } from "@finex/shared/planning/planning.copy.js";
import { router } from "expo-router";
import { useCommand } from "@/data/query";
import { DeleteActions } from "@/ui/DeleteActions";
import { Sheet, useSheet } from "@/ui/sheets";
import { color } from "@/ui/theme";
import { Txt } from "@/ui/Txt";

/** Opened from the page of the budget or goal, which goes away with it. */
export function DeletePlanningSheet({ budget }: { budget: BudgetDto }) {
  const { close } = useSheet();
  const copy = planningCopy[budget.direction];
  const name = budget.name ?? copy.fallbackName;
  const remove = useCommand(planningCommands(budget.direction)["delete-budget"], () => {
    close();
    router.back();
  });
  return (
    <Sheet
      title={copy.deleteTitle}
      error={remove.error}
      footer={<DeleteActions pending={remove.pending} onDelete={() => remove.run({ budget_id: budget.id, budget_name: name })} />}
    >
      <Txt size={14} color={color.inkSoft}>
        {`«${name}» dejará de aparecer en tu resumen. Los movimientos que tenía vinculados se conservan, solo pierden el vínculo.`}
      </Txt>
    </Sheet>
  );
}
