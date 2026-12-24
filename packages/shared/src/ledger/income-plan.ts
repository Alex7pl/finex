import { Schema } from "effect";
import { cents, decimal } from "../money.js";

/** A share of the income for a goal or a spending cap. */
const PlanPart = Schema.Struct({ budget_id: Schema.UUID, amount: Schema.String });
export type PlanPart = typeof PlanPart.Type;
const MovementState = Schema.Literal("Pending", "Mixed", "Completed");

const plan = {
  /** Goals fed by what stays in the account the income arrives at. What stays is never stored: it is what is not moved. */
  stay: Schema.Array(PlanPart),
  /** What moves to other accounts, one per account, with the goals each one feeds. */
  transfers: Schema.Array(
    Schema.Struct({ account_id: Schema.UUID, amount: Schema.String, goals: Schema.Array(PlanPart) }),
  ),
  /** Spending caps. They are only a plan and create no movements. */
  budgets: Schema.Array(PlanPart),
};
/** How an income is shared out every month. */
export const IncomePlan = Schema.Struct(plan);
export type IncomePlan = typeof IncomePlan.Type;

export const IncomePlanDto = Schema.Struct({
  ...plan,
  /** What has happened to the plan in the current month (Europe/Madrid). */
  month: Schema.Struct({
    /** What arrives this month when it is not the usual amount. */
    amount: Schema.NullOr(Schema.String),
    /** The payment that carries the goals of `stay`; `made` when it was created from the plan. */
    income: Schema.NullOr(Schema.Struct({ id: Schema.UUID, state: MovementState, made: Schema.Boolean })),
    transfers: Schema.Array(Schema.Struct({ account_id: Schema.UUID, id: Schema.UUID, state: MovementState })),
  }),
});
export type IncomePlanDto = typeof IncomePlanDto.Type;

const c = (value: string) => Number(cents(value));
export const sumOf = (parts: readonly { amount: string }[]) => parts.reduce((sum, part) => sum + c(part.amount), 0);
export const planGoals = (plan: IncomePlan) => [...plan.stay, ...plan.transfers.flatMap((transfer) => transfer.goals)];

/** The two limits, in cents. Both measure what arrives, and what is left of either is negative when it does not fit. */
export function planTotals(plan: IncomePlan, amount: number) {
  const moved = sumOf(plan.transfers);
  const goals = sumOf(planGoals(plan));
  const budgets = sumOf(plan.budgets);
  const kept = amount - moved;
  return {
    amount, moved, kept, goals, budgets,
    planned: goals + budgets,
    /** Can still move: what stays and is not for a goal. */
    leftToMove: kept - sumOf(plan.stay),
    /** Can still be assigned to a goal or a cap. */
    leftToPlan: amount - goals - budgets,
  };
}
export function planFits(plan: IncomePlan, amount: number) {
  const { leftToMove, leftToPlan } = planTotals(plan, amount);
  return leftToMove >= 0 && leftToPlan >= 0;
}

/** The income arrives at another account: a transfer to it makes no sense, and its goals stay there. */
export function landPlan<P extends IncomePlan>(plan: P, account: string): P {
  const same = plan.transfers.find((transfer) => transfer.account_id === account);
  if (!same) return plan;
  return {
    ...plan,
    stay: [...plan.stay, ...same.goals],
    transfers: plan.transfers.filter((transfer) => transfer !== same),
  };
}

interface Line {
  account_id: string;
  amount: string;
  state: "Pending" | "Completed";
}
/** Splits the lines of a movement so each goal takes its part; the rest counts towards nothing. Null when they do not fit. */
export function goalLines(lines: readonly Line[], goals: readonly PlanPart[]) {
  const left = goals.map((goal) => ({ id: goal.budget_id, amount: c(goal.amount) }));
  const slots = new Map<string, { account_id: string; state: Line["state"]; amount: number }>();
  for (const { account_id, amount, state } of lines) {
    const key = `${account_id} ${state}`;
    slots.set(key, { account_id, state, amount: (slots.get(key)?.amount ?? 0) + c(amount) });
  }
  const result: (Line & { budget_id: string | null })[] = [];
  for (const { account_id, state, amount } of slots.values()) {
    let free = amount;
    const add = (value: number, budget_id: string | null) => {
      if (value) result.push({ account_id, amount: decimal(BigInt(value)), state, budget_id });
      free -= value;
    };
    for (const goal of left) {
      const part = Math.min(free, goal.amount);
      goal.amount -= part;
      add(part, goal.id);
    }
    add(free, null);
  }
  return left.some((goal) => goal.amount) ? null : result;
}
