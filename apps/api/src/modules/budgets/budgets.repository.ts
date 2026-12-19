import { Context, Effect } from "effect";
import type { DatabaseError } from "@/shared/errors.js";
import type { budgets } from "@/db/schema/budgets.js";
export type BudgetRow = typeof budgets.$inferSelect;
export type BudgetWrite = Pick<
  BudgetRow,
  "name" | "direction" | "limit_amount" | "period"
>;
/** `net` and `pending_net` are signed sums of linked lines: expenses negative, income and transfers positive. */
export type BudgetSummary = BudgetRow & { net: string; pending_net: string };
export type BudgetListFilters = {
  month: string;
  accountId?: string;
  direction?: BudgetRow["direction"];
  id?: string;
};
export class BudgetRepository extends Context.Tag("BudgetRepository")<
  BudgetRepository,
  {
    list: (
      user: string,
      filters: BudgetListFilters,
    ) => Effect.Effect<BudgetSummary[], DatabaseError>;
    create: (
      user: string,
      data: BudgetWrite,
    ) => Effect.Effect<BudgetRow, DatabaseError>;
    update: (
      user: string,
      id: string,
      data: Partial<BudgetWrite>,
    ) => Effect.Effect<BudgetRow | null, DatabaseError>;
    delete: (user: string, id: string) => Effect.Effect<boolean, DatabaseError>;
    ownsAccount: (
      user: string,
      id: string,
    ) => Effect.Effect<boolean, DatabaseError>;
  }
>() {}
