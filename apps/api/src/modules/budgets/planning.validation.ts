import { Effect } from "effect";
import { z } from "zod";
import { ValidationError } from "@finex/shared/errors.js";
import { daysInMonth } from "@finex/shared/dates.js";
import { cents } from "@/shared/money.js";
export const nonNegativeMoney = z
  .string()
  .regex(/^(0|[1-9]\d{0,9})(\.\d{1,2})?$/);
export const positiveMoney = nonNegativeMoney.pipe(
  z.string().refine((value) => cents(value) > 0n, "Must be positive"),
);
export const monthSchema = z.string().regex(/^[1-9]\d{3}-(0[1-9]|1[0-2])$/);
export const daySchema = z.iso
  .date()
  .refine((value) => value >= "1970-01-01", "Must be 1970 or later");
export const listQuery = z.strictObject({
  /** The exact day whose period is shown, instead of a month. */
  date: daySchema.optional(),
  month: monthSchema.optional(),
  accountId: z.uuid().optional(),
  direction: z.enum(["spending", "saving"]).optional(),
});
export const historyQuery = z.strictObject({
  month: monthSchema.optional(),
  periods: z
    .string()
    .regex(/^(\d|1\d|2[0-4])$/)
    .transform(Number)
    .default(6),
});
export const name = z.string().trim().min(1).max(200);
export function invalid(message: string) {
  return new ValidationError({ message, issues: [] });
}
export function parse<T extends z.ZodType>(schema: T, raw: unknown) {
  const result = schema.safeParse(raw);
  return result.success
    ? Effect.succeed(result.data)
    : Effect.fail(
        new ValidationError({
          message: "Invalid input",
          issues: result.error.issues.map((i) => ({
            path: i.path.map(String),
            message: i.message,
          })),
        }),
      );
}
/** Today in Europe/Madrid, `YYYY-MM-DD`. */
export function currentDate() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date());
}
/** The day whose period stands for `month`: today's day in that month, or its last one if it is shorter. */
export function dayIn(month: string, today = currentDate()) {
  const day = Math.min(Number(today.slice(8)), daysInMonth(month));
  return `${month}-${String(day).padStart(2, "0")}`;
}
export function currentMonth() {
  return currentDate().slice(0, 7);
}
