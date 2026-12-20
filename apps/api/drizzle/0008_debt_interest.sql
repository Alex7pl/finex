CREATE TYPE "public"."debt_payment_type" AS ENUM('installments', 'maturity');--> statement-breakpoint
ALTER TABLE "debts" ALTER COLUMN "quota" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "debts" ADD COLUMN "interest_rate" numeric(5, 2);--> statement-breakpoint
ALTER TABLE "debts" ADD COLUMN "payment_type" "debt_payment_type" DEFAULT 'installments' NOT NULL;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "interest_amount" numeric(12, 2);--> statement-breakpoint
ALTER TABLE "debts" ADD CONSTRAINT "debts_quota_matches_payment_type" CHECK (("debts"."payment_type" = 'maturity') = ("debts"."quota" IS NULL));--> statement-breakpoint
ALTER TABLE "debts" ADD CONSTRAINT "debts_maturity_requires_terms" CHECK ("debts"."payment_type" <> 'maturity' OR ("debts"."capital" IS NOT NULL AND "debts"."time_limit" IS NOT NULL));--> statement-breakpoint
ALTER TABLE "debts" ADD CONSTRAINT "debts_interest_rate_range" CHECK ("debts"."interest_rate" IS NULL OR ("debts"."interest_rate" > 0 AND "debts"."interest_rate" <= 100));--> statement-breakpoint
ALTER TABLE "debts" ADD CONSTRAINT "debts_interest_rate_terms" CHECK ("debts"."interest_rate" IS NULL OR ("debts"."capital" IS NOT NULL AND "debts"."interests" IS NULL));--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_interest_within_amount" CHECK ("transactions"."interest_amount" IS NULL OR ("transactions"."interest_amount" >= 0 AND "transactions"."interest_amount" <= abs("transactions"."amount")));