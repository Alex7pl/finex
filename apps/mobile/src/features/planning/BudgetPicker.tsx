import { madridDay } from "@finex/shared/dates.js";
import { budgetsFor, type MovementType } from "@finex/shared/movements/movements.form.js";
import { planningCard } from "@finex/shared/planning/planning.metrics.js";
import { useBudgets } from "@/data/queries";
import { OptionRow } from "@/ui/List";
import { Orb } from "@/ui/Orb";
import { Sheet, useSheet } from "@/ui/sheets";

interface BudgetPickerProps {
  title: string;
  /** Goals are for any movement; budgets, only for expenses. */
  type: MovementType;
  value: string | null;
  /** What choosing none of them is called. */
  none: string;
  onPick: (id: string | null) => void;
}

export function BudgetPicker({ title, type, value, none, onPick }: BudgetPickerProps) {
  const { close } = useSheet();
  const { data } = useBudgets();
  const today = madridDay(new Date());
  const pick = (id: string | null) => () => { onPick(id); close(); };
  return (
    <Sheet title={title}>
      <OptionRow label={none} selected={!value} onPress={pick(null)} />
      {budgetsFor(type, data?.items ?? []).map((budget) => {
        const card = planningCard(budget, today);
        const goal = budget.direction === "saving";
        return (
          <OptionRow
            key={budget.id}
            label={`${budget.name ?? "Presupuesto"}${goal && type === "expense" ? " (objetivo)" : ""}`}
            sub={goal ? card.line : `${card.big} ${card.sub}`}
            mark={<Orb size={32} fill={card.fill} tone={card.alert ? "ember" : "gold"} dashed={card.exceeded} />}
            selected={budget.id === value}
            onPress={pick(budget.id)}
          />
        );
      })}
    </Sheet>
  );
}
