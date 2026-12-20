import { BudgetDirection } from "../budgets/budgets.schema.js";
import { CategoryDto } from "../categories/categories.schema.js";
import { Schema } from "effect";

export const TransactionType = Schema.Literal(
  "income", "expense", "transfer",
);
export const TransactionKind = Schema.Literal("income", "expense", "transfer");
export const TransactionState = Schema.Literal("Completed", "Pending", "Mixed");
export const TransactionAccount = Schema.Struct({
  id: Schema.UUID,
  name: Schema.String,
  color: Schema.NullOr(Schema.String),
});
export const TransactionBudget = Schema.Struct({
  id: Schema.UUID,
  name: Schema.NullOr(Schema.String),
  direction: BudgetDirection,
});
export const TransactionSplit = Schema.Struct({
  id: Schema.UUID,
  account: TransactionAccount,
  amount: Schema.String,
  state: Schema.Literal("Completed", "Pending"),
  budget: Schema.NullOr(TransactionBudget),
});
/** The debt or income a movement was accrued from. */
export const TransactionSource = Schema.Struct({
  kind: Schema.Literal("debt", "income"),
  id: Schema.UUID,
  name: Schema.String,
});

/** One item per transaction, including all legs of an internal transfer. Money is decimal text. */
export const TransactionDto = Schema.Struct({
  id: Schema.UUID,
  type: TransactionType,
  kind: TransactionKind,
  description: Schema.NullOr(Schema.String),
  category_id: Schema.NullOr(Schema.UUID),
  category: Schema.NullOr(CategoryDto),
  amount: Schema.String,
  /** How much of a debt payment was interest; null unless the debt has a rate. */
  interest_amount: Schema.NullOr(Schema.String),
  created_at: Schema.String,
  updated_at: Schema.String,
  debt_id: Schema.NullOr(Schema.UUID),
  income_id: Schema.NullOr(Schema.UUID),
  source: Schema.NullOr(TransactionSource),
  state: TransactionState,
  is_internal_transfer: Schema.Boolean,
  from_account: Schema.NullOr(TransactionAccount),
  splits: Schema.Array(TransactionSplit),
});
export type TransactionDto = typeof TransactionDto.Type;

/** `balance_after` is the balance of the accounts in the account filter (all accounts without one) right after the movement. */
export const TransactionListItem = Schema.Struct({
  ...TransactionDto.fields,
  balance_after: Schema.String,
});
export type TransactionListItem = typeof TransactionListItem.Type;

/** Balance of one affected account around a movement; `pending` is what has not been settled on it yet. */
export const TransactionEffect = Schema.Struct({
  account: TransactionAccount,
  before: Schema.String,
  after: Schema.String,
  pending: Schema.String,
});
export const TransactionDetail = Schema.Struct({
  ...TransactionDto.fields,
  effects: Schema.Array(TransactionEffect),
});
export type TransactionDetail = typeof TransactionDetail.Type;

/** Totals over every movement matching the filters, not only the returned page. */
export const TransactionSummary = Schema.Struct({
  income: Schema.String,
  expense: Schema.String,
  net: Schema.String,
  moved: Schema.String,
  counts: Schema.Struct({
    income: Schema.Number,
    expense: Schema.Number,
    transfer: Schema.Number,
  }),
});

export const TransactionList = Schema.Struct({
  items: Schema.Array(TransactionListItem),
  summary: TransactionSummary,
  total: Schema.Number,
  page: Schema.Number,
  limit: Schema.Number,
  has_more: Schema.Boolean,
});
export type TransactionList = typeof TransactionList.Type;

export type TransactionFilters = {
  accountIds: readonly string[];
  categoryIds: readonly string[];
  uncategorized?: boolean;
  types: readonly (typeof TransactionType.Type)[];
  kind?: typeof TransactionKind.Type;
  states: readonly (typeof TransactionState.Type)[];
  budgetId?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  minAmount?: string;
  maxAmount?: string;
  debtId?: string;
  incomeId?: string;
  internalTransfer?: boolean;
  page: number;
  limit: number;
  sortBy: "date" | "amount" | "description";
  sortOrder: "asc" | "desc";
};

export const SetTransactionCategoryInput = Schema.Struct({ category_id: Schema.NullOr(Schema.UUID) });
