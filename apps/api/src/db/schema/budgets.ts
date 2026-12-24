import { sql } from "drizzle-orm";
import { check, date, index, pgEnum, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { idColumn, moneyColumn, timestampColumns } from "../helpers.js";
import { users } from "./users.js";

export const budgetDirectionEnum = pgEnum("budget_direction", ["spending", "saving"]);
export const budgetPeriodEnum = pgEnum("budget_period", ["monthly", "quarterly", "yearly"]);

/** Spending caps and savings goals. Progress comes from transactions_splits.budget_id, never stored. */
export const budgets = pgTable(
  "budgets",
  {
    ...idColumn,

    user_id: uuid("user_id")
      .references(() => users.id, { onDelete: "cascade", onUpdate: "cascade" })
      .notNull(),

    name: text("name"),

    direction: budgetDirectionEnum("direction").notNull().default("spending"),
    limit_amount: moneyColumn("limit_amount").notNull(),
    // NULL never resets: the budget counts lines of every date.
    period: budgetPeriodEnum("period"),
    // Day periods are counted from, both ways. Any 1 January gives calendar months, quarters and years.
    period_anchor: date("period_anchor").notNull().default("2026-01-01"),

    ...timestampColumns,
  },
  (table) => [
    index("budgets_user_id_idx").on(table.user_id),
    check("budgets_limit_amount_positive", sql`${table.limit_amount} > 0`),
  ],
);
