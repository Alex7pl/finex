import { Schema } from "effect";
import { IncomePlanDto, type IncomePlan } from "./income-plan.js";

/**
 * Amounts are decimal strings. `interests` is a total monetary amount; `interest_rate` is the annual nominal percentage.
 * `amount` is null for a debt paid at maturity. The `month_*` amounts cover the requested month (Europe/Madrid).
 * `remaining_amount` is the outstanding capital for an installment debt with a rate, and total minus settled otherwise.
 */
export const SourceDto = Schema.Struct({
  id: Schema.UUID,
  kind: Schema.Literal("debt", "income"),
  name: Schema.String,
  account_id: Schema.UUID,
  category_id: Schema.NullOr(Schema.UUID),
  amount: Schema.NullOr(Schema.String),
  is_active: Schema.Boolean,
  payment_type: Schema.NullOr(Schema.Literal("installments", "maturity")),
  interest_rate: Schema.NullOr(Schema.String),
  capital: Schema.NullOr(Schema.String),
  interests: Schema.NullOr(Schema.String),
  time_limit: Schema.NullOr(Schema.String),
  accrued_amount: Schema.String,
  settled_amount: Schema.String,
  pending_amount: Schema.String,
  total_amount: Schema.NullOr(Schema.String),
  remaining_amount: Schema.NullOr(Schema.String),
  interest_total: Schema.NullOr(Schema.String),
  interest_paid: Schema.NullOr(Schema.String),
  installments_left: Schema.NullOr(Schema.Number),
  end_month: Schema.NullOr(Schema.String),
  next_interest: Schema.NullOr(Schema.String),
  payoff_amount: Schema.NullOr(Schema.String),
  month_accrued_amount: Schema.String,
  month_settled_amount: Schema.String,
  transaction_count: Schema.Number,
  /** How an income is shared out; null in debts and until it is planned. */
  plan: Schema.NullOr(IncomePlanDto),
  created_at: Schema.String,
  updated_at: Schema.String,
});
export type SourceDto = typeof SourceDto.Type;
/** `/incomes` and `/debts`. */
export const SourceList = Schema.Struct({ items: Schema.Array(SourceDto) });
export type SourceKind = SourceDto["kind"];
/** One point per month with movements, oldest first; `interest` is the interest part of that month's movements. */
export const SourceHistory = Schema.Struct({
  id: Schema.UUID,
  points: Schema.Array(Schema.Struct({
    month: Schema.String, accrued: Schema.String, settled: Schema.String, interest: Schema.String,
  })),
});
export type SourceHistory = typeof SourceHistory.Type;
export type SourceWrite = {
  name: string; account_id: string; category_id: string | null; amount: string | null;
  is_active: boolean; capital: string | null; interests: string | null; time_limit: string | null;
  payment_type?: "installments" | "maturity"; interest_rate?: string | null;
};
/** `budget_id` counts the line towards a spending cap or savings goal. */
export type SplitWrite = { account_id: string; amount: string; state: "Pending" | "Completed"; budget_id?: string | null };
/** `date` is the day in Europe/Madrid (`YYYY-MM-DD`): today when creating without it, unchanged when updating without it. */
export type MovementWrite = {
  date?: string;
  type: "income" | "expense"; amount: string; description: string | null;
  category_id: string | null; splits: readonly SplitWrite[];
};
export type TransferWrite = {
  date?: string;
  type: "transfer"; amount: string; description: string | null;
  from_account_id: string; splits: readonly SplitWrite[];
};
/** `amount` is what arrives this month; null while it is the usual amount. */
export type IncomePlanWrite = IncomePlan & { amount: string | null };
export type AccrualWrite = {
  amount?: string; description?: string; splits?: readonly SplitWrite[];
};
export class SourceNotFound extends Schema.TaggedError<SourceNotFound>()("SourceNotFound", { id: Schema.String }) {}
