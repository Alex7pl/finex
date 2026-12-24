import { parseAmountInput } from "@finex/shared/accounts/accounts.form.js";
import type { BudgetDto } from "@finex/shared/budgets/budgets.schema.js";
import { madridDay } from "@finex/shared/dates.js";
import { cents } from "@finex/shared/money.js";
import { planningCommands } from "@finex/shared/planning/planning.commands.js";
import { calendarAnchor, periodOptions, planningCopy, resetNote, type PlanningDirection } from "@finex/shared/planning/planning.copy.js";
import { limitOutcome } from "@finex/shared/planning/planning.metrics.js";
import { inputAmount } from "@finex/shared/sources/sources.metrics.js";
import { useState } from "react";
import { useCommand } from "@/data/query";
import { openPlanItem, showSection } from "@/features/plan/plan";
import { Button } from "@/ui/Button";
import { DateField } from "@/ui/DateField";
import { Field } from "@/ui/Field";
import { Outcome } from "@/ui/Figures";
import { SectionTitle } from "@/ui/List";
import { Segmented } from "@/ui/Segmented";
import { Sheet, useSheet } from "@/ui/sheets";
import { color } from "@/ui/theme";
import { Txt } from "@/ui/Txt";

interface PlanningSheetProps {
  direction: PlanningDirection;
  /** The one being edited; without it, a new one is created. */
  budget?: BudgetDto;
}

export function PlanningSheet({ direction, budget }: PlanningSheetProps) {
  const { close } = useSheet();
  const copy = planningCopy[direction];
  const save = useCommand(planningCommands(direction)[budget ? "update-budget" : "create-budget"], ({ id }) => {
    close();
    if (budget || !id) return;
    showSection(copy.section);
    openPlanItem(copy.section, id);
  });
  const [name, setName] = useState(budget?.name ?? "");
  const [limit, setLimit] = useState(budget ? inputAmount(Number(cents(budget.limit))) : "");
  const [period, setPeriod] = useState<string>(budget?.period ?? periodOptions[0].value);
  const [anchor, setAnchor] = useState(budget?.period_anchor ?? calendarAnchor(madridDay(new Date())));
  const amount = parseAmountInput(limit);
  return (
    <Sheet
      title={budget ? copy.edit : copy.create}
      error={save.error}
      footer={
        <Button
          grow
          label={save.pending ? (budget ? "Guardando…" : copy.submitting) : budget ? "Guardar cambios" : copy.submit}
          busy={save.pending}
          onPress={() => save.run({ budget_id: budget?.id ?? "", name, limit, period, period_anchor: anchor })}
        />
      }
    >
      <Field label="Nombre" value={name} onChangeText={setName} maxLength={60} placeholder={copy.namePlaceholder} />
      <Field large label={copy.amountLabel} value={limit} onChangeText={setLimit} keyboardType="decimal-pad" placeholder="0,00" />
      {direction === "spending" ? (
        <>
          <SectionTitle style={{ paddingTop: 20 }}>Se reinicia</SectionTitle>
          <Segmented label="Se reinicia" options={periodOptions} value={period} onChange={setPeriod} />
          <DateField label="Contando desde" value={anchor} onChange={setAnchor} />
          <Txt size={12} color={color.inkMuted} style={{ marginTop: 8 }}>{resetNote(period, anchor)}</Txt>
        </>
      ) : null}
      {budget && direction === "spending" && (period !== budget.period || anchor !== budget.period_anchor) ? (
        // What was spent in another period is only known by the API.
        <Txt size={13} color={color.inkMuted} style={{ marginTop: 14 }}>Al guardar se contará lo gastado en el nuevo periodo.</Txt>
      ) : budget && amount ? (
        <Outcome cells={[limitOutcome(budget, amount)]} />
      ) : null}
    </Sheet>
  );
}
