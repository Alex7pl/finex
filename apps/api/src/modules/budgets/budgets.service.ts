import { Effect } from "effect";
import { z } from "zod";
import { BudgetNotFound } from "@finex/shared/budgets/budgets.errors.js";
import { CurrentUser } from "@/runtime/request-context.js";
import {
  BudgetRepository,
  type BudgetSummary,
  type BudgetWrite,
} from "./budgets.repository.js";
import { cents, money, progress } from "@/shared/money.js";
import {
  currentDate,
  currentMonth,
  dayIn,
  historyQuery,
  invalid,
  listQuery,
  name,
  parse,
  positiveMoney,
} from "./planning.validation.js";
const anchor = z.iso
  .date()
  .refine((value) => value >= "1970-01-01", "Must be 1970 or later");
const input = z.strictObject({
  name,
  direction: z.enum(["spending", "saving"]).default("spending"),
  limit: positiveMoney,
  period: z.enum(["monthly", "quarterly", "yearly"]).nullable().default(null),
  // Without it, the default of the table: calendar periods.
  period_anchor: anchor.optional(),
});
const patch = z
  .strictObject({
    name,
    direction: z.enum(["spending", "saving"]),
    limit: positiveMoney,
    period: z.enum(["monthly", "quarterly", "yearly"]).nullable(),
    period_anchor: anchor,
  })
  .partial()
  .refine((x) => Object.keys(x).length > 0, "Empty update");
const write = ({ limit, ...rest }: { limit?: string } & Partial<BudgetWrite>) => ({
  ...rest,
  ...(limit === undefined ? {} : { limit_amount: limit }),
});
// Lines are signed (expenses negative): a cap reports what was spent, a goal what was reached.
const signOf = (row: Pick<BudgetSummary, "direction">) =>
  row.direction === "spending" ? -1n : 1n;
export function budgetDto(row: BudgetSummary, month: string) {
  const sign = signOf(row);
  const limit = cents(row.limit_amount),
    current = sign * cents(row.net);
  return {
    id: row.id,
    name: row.name,
    direction: row.direction,
    limit: row.limit_amount,
    period: row.period,
    period_anchor: row.period_anchor,
    month,
    period_start: row.period_start,
    period_end: row.period_end,
    current: money(current),
    pending: money(sign * cents(row.pending_net)),
    remaining: money(limit > current ? limit - current : 0n),
    exceeded: money(current > limit ? current - limit : 0n),
    progress_percent: progress(current, limit),
    created_at: row.created_at.toISOString(),
    updated_at: row.updated_at.toISOString(),
  };
}
export function listBudgets(raw: unknown, rawId?: unknown) {
  return Effect.gen(function* () {
    const user = yield* CurrentUser;
    const repo = yield* BudgetRepository;
    const query = yield* parse(listQuery, raw);
    const id = rawId === undefined ? undefined : yield* parse(z.uuid(), rawId);
    const month = query.month ?? currentMonth();
    if (query.accountId && !(yield* repo.ownsAccount(user.id, query.accountId)))
      return yield* Effect.fail(invalid("Unknown account"));
    const rows = yield* repo.list(user.id, {
      date: dayIn(month),
      accountId: query.accountId,
      direction: query.direction,
      id,
    });
    if (id && !rows.length)
      return yield* Effect.fail(new BudgetNotFound({ id }));
    return id
      ? budgetDto(rows[0]!, month)
      : { items: rows.map((r) => budgetDto(r, month)), month };
  });
}
export function budgetHistory(rawId: unknown, raw: unknown) {
  return Effect.gen(function* () {
    const user = yield* CurrentUser;
    const repo = yield* BudgetRepository;
    const id = yield* parse(z.uuid(), rawId);
    const query = yield* parse(historyQuery, raw);
    const month = query.month ?? currentMonth();
    const [row] = yield* repo.list(user.id, { date: dayIn(month), id });
    if (!row) return yield* Effect.fail(new BudgetNotFound({ id }));
    const rows = yield* repo.history(user.id, { id, date: dayIn(month), periods: query.periods });
    const amount = (value: string) => money(signOf(row) * cents(value));
    return {
      id,
      granularity: row.period ? ("day" as const) : ("month" as const),
      period_start: row.period_start,
      period_end: row.period_end,
      points: rows
        .filter((r) => r.kind === "point")
        .map((r) => ({ date: r.start, amount: amount(r.amount) })),
      previous: rows
        .filter((r) => r.kind === "previous")
        .map((r) => ({ start: r.start, end: r.end!, amount: amount(r.amount) })),
    };
  });
}
export function createBudget(raw: unknown) {
  return Effect.gen(function* () {
    const user = yield* CurrentUser;
    const repo = yield* BudgetRepository;
    const { limit, ...data } = yield* parse(input, raw);
    const row = yield* repo.create(user.id, { ...data, limit_amount: limit });
    return yield* listBudgets({}, row.id);
  });
}
export function updateBudget(rawId: unknown, raw: unknown) {
  return Effect.gen(function* () {
    const user = yield* CurrentUser;
    const repo = yield* BudgetRepository;
    const id = yield* parse(z.uuid(), rawId);
    const data = yield* parse(patch, raw);
    if (!(yield* repo.update(user.id, id, write(data))))
      return yield* Effect.fail(new BudgetNotFound({ id }));
    return yield* listBudgets({}, id);
  });
}
export function resetBudgets() {
  return Effect.gen(function* () {
    const user = yield* CurrentUser;
    const repo = yield* BudgetRepository;
    return { reset: yield* repo.resetAll(user.id, currentDate()) };
  });
}
export function deleteBudget(rawId: unknown) {
  return Effect.gen(function* () {
    const user = yield* CurrentUser;
    const repo = yield* BudgetRepository;
    const id = yield* parse(z.uuid(), rawId);
    if (!(yield* repo.delete(user.id, id)))
      return yield* Effect.fail(new BudgetNotFound({ id }));
    return { deleted: true };
  });
}
