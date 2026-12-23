import type { BudgetDto } from "@finex/shared/budgets/budgets.schema.js";
import type { SourceDto } from "@finex/shared/ledger/ledger.schema.js";
import { planningCopy } from "@finex/shared/planning/planning.copy.js";
import { planningCard } from "@finex/shared/planning/planning.metrics.js";
import { sourceCard } from "@finex/shared/sources/sources.metrics.js";
import type { OrbProps } from "@/ui/Orb";
import { color } from "@/ui/theme";

/** Everything in the plan is an orb, a figure and a line, whatever it is. */
export interface PlanLook {
  name: string;
  status: string;
  /** Colour of the status and the line: whether it needs attention. */
  tint: string;
  orb: Omit<OrbProps, "size">;
  big: string;
  bigColor: string;
  sub: string;
  line: string;
  pending: string | null;
}

const tint = (alert: boolean) => (alert ? color.danger : color.petrol);

export function budgetLook(budget: BudgetDto, today: string): PlanLook {
  const card = planningCard(budget, today);
  return {
    name: budget.name ?? planningCopy[budget.direction].fallbackName,
    status: card.status,
    tint: tint(card.alert),
    orb: { fill: card.fill, tone: card.alert ? "ember" : "gold", pace: card.paceLevel, dashed: card.exceeded },
    big: card.big,
    bigColor: card.exceeded ? color.danger : color.ink,
    sub: card.sub,
    line: card.line,
    pending: card.pending,
  };
}

export function sourceLook(item: SourceDto, month: string): PlanLook {
  const card = sourceCard(item, month);
  return {
    name: item.name,
    status: card.status,
    tint: tint(card.alert),
    orb: { fill: card.fill, tone: card.tone, dashed: card.dashed },
    big: card.big,
    bigColor: color.ink,
    sub: card.sub,
    line: card.line,
    pending: null,
  };
}
