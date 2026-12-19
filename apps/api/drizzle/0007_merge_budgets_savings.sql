CREATE EXTENSION IF NOT EXISTS unaccent;--> statement-breakpoint
CREATE TYPE "public"."budget_direction" AS ENUM('spending', 'saving');--> statement-breakpoint
CREATE TYPE "public"."budget_period" AS ENUM('monthly', 'quarterly', 'yearly');--> statement-breakpoint
ALTER TABLE "budgets" DROP CONSTRAINT "budgets_monthly_limit_positive";--> statement-breakpoint
ALTER TABLE "budgets" DROP CONSTRAINT "budgets_category_id_categories_id_fk";
--> statement-breakpoint
ALTER TABLE "budgets" ADD COLUMN "direction" "budget_direction" DEFAULT 'spending' NOT NULL;--> statement-breakpoint
ALTER TABLE "budgets" RENAME COLUMN "monthly_limit" TO "limit_amount";--> statement-breakpoint
ALTER TABLE "budgets" ADD COLUMN "period" "budget_period";--> statement-breakpoint
-- Every budget that existed before this migration was a monthly spending cap.
UPDATE "budgets" SET "period" = 'monthly';--> statement-breakpoint
ALTER TABLE "transactions_splits" ADD COLUMN "budget_id" uuid;--> statement-breakpoint
ALTER TABLE "transactions_splits" ADD CONSTRAINT "transactions_splits_budget_id_budgets_id_fk" FOREIGN KEY ("budget_id") REFERENCES "public"."budgets"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "transactions_splits_budget_id_idx" ON "transactions_splits" USING btree ("budget_id");--> statement-breakpoint
-- Budgets used to count expenses by category. Link those lines so the figures survive the change.
-- Budgets without a category (catch-all) are not linked: a line holds one budget and the specific one wins.
UPDATE "transactions_splits" s SET "budget_id" = m."budget_id"
FROM (
	SELECT DISTINCT ON (t."id") t."id" AS "transaction_id", b."id" AS "budget_id"
	FROM "transactions" t
	JOIN "budgets" b ON b."user_id" = t."user_id" AND b."category_id" = t."category_id"
	WHERE t."type" = 'expense'
	ORDER BY t."id", b."created_at", b."id"
) m
WHERE s."transaction_id" = m."transaction_id";--> statement-breakpoint
-- Goals keep id, name and target. current_amount is dropped: progress now comes from linked lines.
INSERT INTO "budgets" ("id", "user_id", "name", "direction", "limit_amount", "period", "created_at", "updated_at")
SELECT "id", "user_id", "name", 'saving', "target_amount", NULL, "created_at", "updated_at"
FROM "savings" WHERE "target_amount" > 0;--> statement-breakpoint
DROP TABLE "savings" CASCADE;--> statement-breakpoint
ALTER TABLE "budgets" DROP COLUMN "about_type";--> statement-breakpoint
ALTER TABLE "budgets" DROP COLUMN "category_id";--> statement-breakpoint
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_limit_amount_positive" CHECK ("budgets"."limit_amount" > 0);
