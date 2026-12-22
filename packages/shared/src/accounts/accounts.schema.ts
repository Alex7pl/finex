import { Schema } from "effect";

export class UpdatedAccount extends Schema.Class<UpdatedAccount>(
  "UpdatedAccount",
)({
  id: Schema.String,
  name: Schema.String,
  color: Schema.NullOr(Schema.String),
  annual_interest_rate: Schema.NullOr(Schema.String),
  interest_payment_rate: Schema.NullOr(Schema.String),

  balance: Schema.String,
}) {}

export class BalancePointHistory extends Schema.Class<BalancePointHistory>(
  "BalancePointHistory",
)({
  date: Schema.String,
  change: Schema.String,
  acumulated_balance: Schema.String,
}) {}

export class HistoryBalance extends Schema.Class<HistoryBalance>(
  "HistoryBalance",
)({
  currency: Schema.String,
  total_balance: Schema.String,
  initial_balance: Schema.String,
  last_period_balance: Schema.String,
  income: Schema.String,
  expenses: Schema.String,
  /** Completed expenses of the period by category, largest first; they add up to `expenses`. `category_id` is null for those without one. */
  expenses_by_category: Schema.Array(
    Schema.Struct({
      category_id: Schema.NullOr(Schema.String),
      name: Schema.NullOr(Schema.String),
      color: Schema.NullOr(Schema.String),
      emoji: Schema.NullOr(Schema.String),
      amount: Schema.String,
      count: Schema.Number,
    }),
  ),
  history: Schema.Array(BalancePointHistory),
}) {}

export type UpdateAccountInput = { name?: string; color?: string };

export class CreateAccountInput extends Schema.Class<CreateAccountInput>(
  "CreateAccountInput",
)({
  name: Schema.String,
  color: Schema.optional(Schema.NullOr(Schema.String)),
  annual_interest_rate: Schema.optional(Schema.NullOr(Schema.String)),
  interest_payment_rate: Schema.optional(Schema.NullOr(Schema.String)),
}) {}
