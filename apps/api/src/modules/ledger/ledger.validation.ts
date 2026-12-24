import { z } from "zod";
import { cents } from "@/shared/money.js";
import { planGoals, sumOf } from "@finex/shared/ledger/income-plan.js";
import { monthlyInterest } from "@finex/shared/ledger/debt-schedule.js";
import { currentDate, monthSchema, name, nonNegativeMoney, positiveMoney } from "../budgets/planning.validation.js";
const common = {
  name, account_id: z.uuid(), category_id: z.uuid().nullable(),
  amount: positiveMoney, is_active: z.boolean(),
};
const debtFields = {
  capital: positiveMoney.nullable(),
  interests: nonNegativeMoney.nullable(),
  time_limit: z.iso.datetime({ offset: true }).nullable(),
  // Annual nominal percentage, above 0 and up to 100.
  interest_rate: z.string().regex(/^(100(\.0{1,2})?|\d{1,2}(\.\d{1,2})?)$/).refine((value) => Number(value) > 0, "Must be positive").nullable(),
  payment_type: z.enum(["installments", "maturity"]),
};
export const incomeInput = z.strictObject({
  ...common, category_id: common.category_id.default(null), is_active: common.is_active.default(true),
});
// A debt at maturity has no quota; an open-ended one (no capital) only has a quota.
export const debtInput = incomeInput.extend({
  amount: common.amount.nullable().default(null),
  capital: debtFields.capital.default(null),
  interests: debtFields.interests.default(null),
  time_limit: debtFields.time_limit.default(null),
  interest_rate: debtFields.interest_rate.default(null),
  payment_type: debtFields.payment_type.default("installments"),
}).superRefine((value, ctx) => {
  const issue = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
  if (value.payment_type === "maturity") {
    if (value.amount !== null) issue("amount", "A debt paid at maturity has no quota");
    if (value.capital === null || value.time_limit === null) issue("time_limit", "A debt paid at maturity needs a capital and a due date");
  } else if (value.amount === null) issue("amount", "An installment debt needs a quota");
  if (value.interest_rate !== null) {
    if (value.capital === null) issue("interest_rate", "A rate needs a capital");
    else if (value.interests !== null) issue("interest_rate", "Use a rate or a total interest amount, not both");
    else if (value.payment_type === "installments" && value.amount !== null
      && cents(value.amount) <= BigInt(monthlyInterest(Number(cents(value.capital)), Number(value.interest_rate)))) {
      issue("amount", "The quota must exceed one month of interest");
    }
  }
});
// PATCH schemas must not apply creation defaults to fields omitted by the caller.
export const incomePatch = z.strictObject(common).partial().refine((x) => Object.keys(x).length > 0, "Empty update");
export const debtPatch = z.strictObject({ ...common, amount: common.amount.nullable(), ...debtFields }).partial().refine((x) => Object.keys(x).length > 0, "Empty update");
export const splitInput = z.strictObject({
  account_id: z.uuid(), amount: positiveMoney, state: z.enum(["Pending", "Completed"]).default("Completed"),
  budget_id: z.uuid().nullable().default(null),
});
export const splitsInput = z.array(splitInput).min(1).max(50);
// Balances leave out future movements, so what has not happened yet is a pending line, not a future date.
const movementDate = z.iso.date()
  .refine((value) => value >= "1970-01-01" && value <= currentDate(), "Must be between 1970 and today").optional();
export const movementInput = z.strictObject({
  date: movementDate,
  type: z.enum(["income", "expense"]), amount: positiveMoney,
  description: z.string().trim().max(1000).nullable().default(null),
  category_id: z.uuid().nullable().default(null), splits: splitsInput,
}).superRefine((value, ctx) => {
  if (value.splits.reduce((sum, s) => sum + cents(s.amount), 0n) !== cents(value.amount)) {
    ctx.addIssue({ code: "custom", path: ["splits"], message: "Split amounts must equal movement amount" });
  }
});
// Transfers leave one owned account and land on one or more others; they never carry a category.
// Two lines may land on the same account when each one counts towards a different goal.
export const transferInput = z.strictObject({
  date: movementDate,
  type: z.literal("transfer"), amount: positiveMoney,
  description: z.string().trim().max(1000).nullable().default(null),
  from_account_id: z.uuid(), splits: splitsInput,
}).superRefine((value, ctx) => {
  if (value.splits.some((s) => s.account_id === value.from_account_id)) {
    ctx.addIssue({ code: "custom", path: ["splits"], message: "Destination accounts must differ from the origin" });
  }
  if (value.splits.reduce((sum, s) => sum + cents(s.amount), 0n) !== cents(value.amount)) {
    ctx.addIssue({ code: "custom", path: ["splits"], message: "Split amounts must equal transfer amount" });
  }
});
export const createMovementInput = z.discriminatedUnion("type", [movementInput, transferInput]);
export const accrualInput = z.strictObject({
  amount: positiveMoney.optional(), description: z.string().trim().max(1000).optional(), splits: splitsInput.optional(),
});
export const sourceQuery = z.strictObject({ month: monthSchema.optional() });
export const settlementInput = z.strictObject({ splits: splitsInput });
const planParts = z.array(z.strictObject({ budget_id: z.uuid(), amount: nonNegativeMoney })).max(50);
// The two limits are not checked here: a plan may exceed what arrives this month, it just cannot create movements.
export const incomePlanInput = z.strictObject({
  amount: positiveMoney.nullable(),
  stay: planParts,
  transfers: z.array(z.strictObject({ account_id: z.uuid(), amount: nonNegativeMoney, goals: planParts })).max(50),
  budgets: planParts,
}).superRefine((plan, ctx) => {
  const issue = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
  const repeated = (ids: readonly string[]) => new Set(ids).size !== ids.length;
  if (repeated(plan.transfers.map((t) => t.account_id))) issue("transfers", "One transfer per account");
  if (repeated([...planGoals(plan), ...plan.budgets].map((part) => part.budget_id))) issue("budgets", "Each goal or budget only once");
  if (plan.transfers.some((t) => sumOf(t.goals) > sumOf([t]))) issue("transfers", "Goals must fit in their transfer");
});
