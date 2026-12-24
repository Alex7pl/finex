import { Effect } from "effect";
import { z } from "zod";
import { CurrentUser } from "@/runtime/request-context.js";
import { SourceNotFound, type SourceKind } from "@finex/shared/ledger/ledger.schema.js";
import { TransactionRepository } from "../transactions/transactions.repository.js";
import { invalid, parse } from "../budgets/planning.validation.js";
import { LedgerRepository } from "./ledger.repository.js";
import { accrualInput, createMovementInput, debtInput, debtPatch, incomeInput, incomePatch, incomePlanInput, settlementInput, sourceQuery } from "./ledger.validation.js";

export function listSources(kind: SourceKind, rawId?: unknown, rawQuery: unknown = {}) {
  return Effect.gen(function* () {
    const user = yield* CurrentUser;
    const repo = yield* LedgerRepository;
    const id = rawId === undefined ? undefined : yield* parse(z.uuid(), rawId);
    const { month } = yield* parse(sourceQuery, rawQuery);
    const rows = yield* repo.list(user.id, kind, id, month);
    if (id && !rows.length) return yield* Effect.fail(new SourceNotFound({ id }));
    return id ? rows[0]! : { items: rows };
  });
}
/** Monthly history of one owned source of this kind. */
export function sourceHistory(kind: SourceKind, rawId: unknown) {
  return Effect.gen(function* () {
    const user = yield* CurrentUser;
    const repo = yield* LedgerRepository;
    const id = yield* parse(z.uuid(), rawId);
    if (!(yield* repo.list(user.id, kind, id)).length) return yield* Effect.fail(new SourceNotFound({ id }));
    return { id, points: yield* repo.history(user.id, kind, id) };
  });
}
export function saveSource(kind: SourceKind, raw: unknown, rawId?: unknown) {
  return Effect.gen(function* () {
    const user = yield* CurrentUser;
    const repo = yield* LedgerRepository;
    const id = rawId === undefined ? undefined : yield* parse(z.uuid(), rawId);
    const schema = kind === "debt" ? (id ? debtPatch : debtInput) : (id ? incomePatch : incomeInput);
    const input = yield* parse(schema, raw);
    const saved = yield* repo.save(user.id, kind, input, id);
    const rows = yield* repo.list(user.id, kind, saved);
    if (!rows[0]) return yield* Effect.fail(new SourceNotFound({ id: saved }));
    return rows[0];
  });
}
/** Runs one of the operations on the plan of an income and answers with the income as it is left. */
function changePlan(rawId: unknown, change: (repo: typeof LedgerRepository.Service, user: string, id: string) => ReturnType<typeof LedgerRepository.Service.createPlanMovements>) {
  return Effect.gen(function* () {
    const user = yield* CurrentUser;
    const repo = yield* LedgerRepository;
    const id = yield* parse(z.uuid(), rawId);
    yield* change(repo, user.id, id);
    const rows = yield* repo.list(user.id, "income", id);
    if (!rows[0]) return yield* Effect.fail(new SourceNotFound({ id }));
    return rows[0];
  });
}
export function savePlan(rawId: unknown, raw: unknown) {
  return Effect.gen(function* () {
    const plan = yield* parse(incomePlanInput, raw);
    return yield* changePlan(rawId, (repo, user, id) => repo.savePlan(user, id, plan));
  });
}
export const createPlanMovements = (rawId: unknown) => changePlan(rawId, (repo, user, id) => repo.createPlanMovements(user, id));
export const deletePlanMovements = (rawId: unknown) => changePlan(rawId, (repo, user, id) => repo.deletePlanMovements(user, id));
export function deleteSource(kind: SourceKind, rawId: unknown) {
  return Effect.gen(function* () {
    const user = yield* CurrentUser;
    const id = yield* parse(z.uuid(), rawId);
    const repo = yield* LedgerRepository;
    yield* repo.delete(user.id, kind, id);
    return { deleted: true };
  });
}
export function createMovement(raw: unknown) {
  return Effect.gen(function* () {
    const user = yield* CurrentUser;
    const data = yield* parse(createMovementInput, raw);
    const repo = yield* LedgerRepository;
    const id = yield* (data.type === "transfer" ? repo.createTransfer(user.id, data) : repo.createMovement(user.id, data));
    const transactions = yield* TransactionRepository;
    const movement = yield* transactions.findById(user.id, id);
    if (!movement) return yield* Effect.fail(invalid("Created movement could not be read"));
    return movement;
  });
}
export function updateMovement(rawId: unknown, raw: unknown) {
  return Effect.gen(function* () {
    const user = yield* CurrentUser;
    const id = yield* parse(z.uuid(), rawId);
    const data = yield* parse(createMovementInput, raw);
    const repo = yield* LedgerRepository;
    yield* repo.updateMovement(user.id, id, data);
    const transactions = yield* TransactionRepository;
    return yield* transactions.findById(user.id, id);
  });
}
export function deleteMovement(rawId: unknown) {
  return Effect.gen(function* () {
    const user = yield* CurrentUser;
    const id = yield* parse(z.uuid(), rawId);
    const repo = yield* LedgerRepository;
    yield* repo.deleteMovement(user.id, id);
    return { deleted: true };
  });
}
export function accrueSource(kind: SourceKind, rawId: unknown, raw: unknown) {
  return Effect.gen(function* () {
    const user = yield* CurrentUser;
    const id = yield* parse(z.uuid(), rawId);
    const data = yield* parse(accrualInput, raw);
    const repo = yield* LedgerRepository;
    const movementId = yield* repo.accrue(user.id, kind, id, data);
    const transactions = yield* TransactionRepository;
    return yield* transactions.findById(user.id, movementId);
  });
}
export function settleMovement(rawId: unknown, raw: unknown) {
  return Effect.gen(function* () {
    const user = yield* CurrentUser;
    const id = yield* parse(z.uuid(), rawId);
    const data = yield* parse(settlementInput, raw);
    const repo = yield* LedgerRepository;
    yield* repo.settle(user.id, id, data.splits);
    const transactions = yield* TransactionRepository;
    return yield* transactions.findById(user.id, id);
  });
}
