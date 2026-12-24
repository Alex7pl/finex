import { Schema } from "effect";
const PositiveMoney = Schema.String.pipe(
  Schema.pattern(/^(?:[1-9]\d{0,9}(?:\.\d{1,2})?|0\.(?:0[1-9]|[1-9]\d?))$/),
);
const Name = Schema.String.pipe(Schema.minLength(1), Schema.maxLength(200));
/** `spending` is a cap on expenses; `saving` is a goal to reach. */
export const BudgetDirection = Schema.Literal("spending", "saving");
export const BudgetPeriod = Schema.Literal("monthly", "quarterly", "yearly");
export const CreateBudgetInput = Schema.Struct({
  name: Name,
  direction: Schema.optional(BudgetDirection),
  limit: PositiveMoney,
  period: Schema.optional(Schema.NullOr(BudgetPeriod)),
  /** Day the periods are counted from, `YYYY-MM-DD`. */
  period_anchor: Schema.optional(Schema.String),
});
export const UpdateBudgetInput = Schema.partial(CreateBudgetInput);
/** `current` is what was spent (spending) or reached (saving), from completed lines linked to the budget. */
export const BudgetDto = Schema.Struct({
  id: Schema.UUID,
  name: Schema.NullOr(Schema.String),
  direction: BudgetDirection,
  limit: Schema.String,
  period: Schema.NullOr(BudgetPeriod),
  /** Day the periods are counted from, both ways. */
  period_anchor: Schema.String,
  month: Schema.String,
  /** First and last day (Europe/Madrid) of the period containing today's day in `month`; null when it never resets. */
  period_start: Schema.NullOr(Schema.String),
  period_end: Schema.NullOr(Schema.String),
  current: Schema.String,
  pending: Schema.String,
  remaining: Schema.String,
  exceeded: Schema.String,
  progress_percent: Schema.Number,
  created_at: Schema.String,
  updated_at: Schema.String,
});
export type BudgetDto = typeof BudgetDto.Type;

/** Net amount per day (`YYYY-MM-DD`, within the period) or per month (`YYYY-MM`, every date), only where there are completed linked lines; `previous` are the periods before the current one, oldest first. */
export const BudgetHistory = Schema.Struct({
  id: Schema.UUID,
  granularity: Schema.Literal("day", "month"),
  period_start: Schema.NullOr(Schema.String),
  period_end: Schema.NullOr(Schema.String),
  points: Schema.Array(
    Schema.Struct({ date: Schema.String, amount: Schema.String }),
  ),
  previous: Schema.Array(
    Schema.Struct({
      start: Schema.String,
      end: Schema.String,
      amount: Schema.String,
    }),
  ),
});
export type BudgetHistory = typeof BudgetHistory.Type;

export const BudgetList = Schema.Struct({
  items: Schema.Array(BudgetDto),
  month: Schema.String,
});
export type BudgetList = typeof BudgetList.Type;

/** How many budgets started a new period. */
export const BudgetsReset = Schema.Struct({ reset: Schema.Number });
