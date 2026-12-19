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
});
export const UpdateBudgetInput = Schema.partial(CreateBudgetInput);
/** `current` is what was spent (spending) or reached (saving), from completed lines linked to the budget. */
export const BudgetDto = Schema.Struct({
  id: Schema.UUID,
  name: Schema.NullOr(Schema.String),
  direction: BudgetDirection,
  limit: Schema.String,
  period: Schema.NullOr(BudgetPeriod),
  month: Schema.String,
  current: Schema.String,
  pending: Schema.String,
  remaining: Schema.String,
  exceeded: Schema.String,
  progress_percent: Schema.Number,
  created_at: Schema.String,
  updated_at: Schema.String,
});
export type BudgetDto = typeof BudgetDto.Type;

export const BudgetList = Schema.Struct({
  items: Schema.Array(BudgetDto),
  month: Schema.String,
});
export type BudgetList = typeof BudgetList.Type;
