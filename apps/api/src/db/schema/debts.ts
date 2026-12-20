import { sql } from "drizzle-orm";
import { boolean, check, index, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { idColumn, moneyColumn, rateColumn, timestampColumns } from "../helpers.js";
import { accounts } from "./accounts.js";
import { categories } from "./categories.js";
import { users } from "./users.js";

export const debtPaymentTypeEnum = pgEnum("debt_payment_type", ["installments", "maturity"]);

export const debts = pgTable("debts", {
  ...idColumn,

  user_id: uuid("user_id")
    .references(() => users.id, { onDelete: "cascade", onUpdate: "cascade" })
    .notNull(),
  account_id: uuid("account_id")
    .references(() => accounts.id, { onDelete: "restrict", onUpdate: "cascade" })
    .notNull(),

  name: text("name").notNull(),
  category_id: uuid("category_id").references(() => categories.id, { onDelete: "set null", onUpdate: "cascade" }),
  is_active: boolean("is_active").notNull().default(true),

  // for debts with interest
  capital: moneyColumn("capital"),
  interests: moneyColumn("interests"),
  time_limit: timestamp("time_limit", { withTimezone: true }),

  // annual nominal percentage; excludes a total interest amount
  interest_rate: rateColumn("interest_rate"),
  payment_type: debtPaymentTypeEnum("payment_type").notNull().default("installments"),

  // monthly installment; a debt paid at maturity has none
  quota: moneyColumn("quota"),

  ...timestampColumns,
}, (table) => [
  index("debts_user_id_idx").on(table.user_id),
  index("debts_account_id_idx").on(table.account_id),
  check("debts_capital_non_negative", sql`${table.capital} IS NULL OR ${table.capital} >= 0`),
  check("debts_interests_non_negative", sql`${table.interests} IS NULL OR ${table.interests} >= 0`),
  check("debts_quota_positive", sql`${table.quota} > 0`),
  check("debts_quota_matches_payment_type", sql`(${table.payment_type} = 'maturity') = (${table.quota} IS NULL)`),
  check("debts_maturity_requires_terms", sql`${table.payment_type} <> 'maturity' OR (${table.capital} IS NOT NULL AND ${table.time_limit} IS NOT NULL)`),
  check("debts_interest_rate_range", sql`${table.interest_rate} IS NULL OR (${table.interest_rate} > 0 AND ${table.interest_rate} <= 100)`),
  check("debts_interest_rate_terms", sql`${table.interest_rate} IS NULL OR (${table.capital} IS NOT NULL AND ${table.interests} IS NULL)`),
  check("debts_interest_requires_capital", sql`${table.capital} IS NOT NULL OR ${table.interests} IS NULL`),
]);
