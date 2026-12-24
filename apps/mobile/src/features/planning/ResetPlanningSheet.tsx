import type { BudgetDto } from "@finex/shared/budgets/budgets.schema.js";
import { planningCommands } from "@finex/shared/planning/planning.commands.js";
import { planningCopy, resetCopy } from "@finex/shared/planning/planning.copy.js";
import { useCommand } from "@/data/query";
import { Button } from "@/ui/Button";
import { Sheet, useSheet } from "@/ui/sheets";
import { color } from "@/ui/theme";
import { Txt } from "@/ui/Txt";

/** Starts a new period today in a budget or, without one, in all of them. */
export function ResetPlanningSheet({ budget }: { budget?: BudgetDto }) {
  const { close } = useSheet();
  const reset = useCommand(planningCommands("spending")[budget ? "reset-budget" : "reset-budgets"], close);
  return (
    <Sheet
      title={budget ? resetCopy.one : resetCopy.allTitle}
      error={reset.error}
      footer={
        <>
          <Button grow kind="secondary" label="Cancelar" onPress={close} />
          <Button
            grow
            label={reset.pending ? resetCopy.submitting : resetCopy.submit}
            busy={reset.pending}
            onPress={() => reset.run({ budget_id: budget?.id ?? "" })}
          />
        </>
      }
    >
      <Txt size={14} color={color.inkSoft}>
        {resetCopy.body(budget ? (budget.name ?? planningCopy.spending.fallbackName) : undefined)}
      </Txt>
    </Sheet>
  );
}
