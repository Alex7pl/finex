import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import test from "node:test";
import express from "express";
import { Effect, Schema } from "effect";
import { SourceDto, SourceHistory, SourceNotFound } from "@finex/shared/ledger/ledger.schema.js";
import { UnauthorizedError } from "@finex/shared/errors.js";
import { CurrentUser } from "@/runtime/request-context.js";
import type { runProtected } from "@/runtime/run-request.js";
import { errorMiddleware } from "@/middleware/error.middleware.js";
import { TransactionRepository } from "../transactions/transactions.repository.js";
import { createTransactionRouter } from "../transactions/transactions.handlers.js";
import { LedgerRepository } from "./ledger.repository.js";
import { createSourceRouter } from "./ledger.handlers.js";

const uuid = "00000000-0000-4000-8000-000000000001";
const user = { id: uuid, email: "user@test.dev" };

test("source and movement HTTP writes preserve strict inputs, ownership context and response contracts", async () => {
  const calls: { method: string; data: unknown }[] = [];
  const months: (string | undefined)[] = [];
  const source = { id: uuid, kind: "debt" as const, name: "Rent", amount: "850.00", account_id: uuid,
    category_id: null, is_active: false, capital: null, interests: null, time_limit: null, payment_type: "installments" as const, interest_rate: null,
    interest_total: null, interest_paid: null, installments_left: null, end_month: null, next_interest: null, payoff_amount: null,
    month_accrued_amount: "0.00", month_settled_amount: "0.00",
    accrued_amount: "0.00", settled_amount: "0.00", pending_amount: "0.00", total_amount: null, remaining_amount: null,
    transaction_count: 0, plan: null, created_at: "2026-10-28T00:00:00Z", updated_at: "2026-10-28T00:00:00Z" };
  let planned = false;
  const movement = { id: uuid, amount: "850.00", debt_id: uuid, income_id: null };
  const repo: typeof LedgerRepository.Service = {
    list: (owner, kind, _id, month) => { assert.equal(owner, uuid); months.push(month); return Effect.succeed(kind === "debt" || planned ? [{ ...source, kind }] : []); },
    history: (owner, kind, id) => { assert.equal(owner, uuid); assert.equal(id, uuid); return Effect.succeed([{ month: "2026-12", accrued: "850.00", settled: "0.00", interest: "0.00" }]); },
    save: (owner, kind, data, id) => { assert.equal(owner, uuid); calls.push({ method: id ? "patch" : kind, data }); return Effect.succeed(uuid); },
    delete: () => Effect.fail(new SourceNotFound({ id: uuid })),
    accrue: (owner, kind, id, data) => { assert.equal(owner, uuid); assert.equal(id, uuid); calls.push({ method: `accrue-${kind}`, data }); return Effect.succeed(uuid); },
    savePlan: (owner, id, data) => { assert.deepEqual([owner, id], [uuid, uuid]); calls.push({ method: "plan", data }); return Effect.void; },
    createPlanMovements: (owner, id) => { assert.deepEqual([owner, id], [uuid, uuid]); calls.push({ method: "plan-create", data: null }); return Effect.void; },
    deletePlanMovements: (owner, id) => { assert.deepEqual([owner, id], [uuid, uuid]); calls.push({ method: "plan-delete", data: null }); return Effect.void; },
    createMovement: (owner, data) => { assert.equal(owner, uuid); calls.push({ method: "movement", data }); return Effect.succeed(uuid); },
    createTransfer: (owner, data) => { assert.equal(owner, uuid); calls.push({ method: "transfer", data }); return Effect.succeed(uuid); },
    updateMovement: (owner, id, data) => { assert.equal(owner, uuid); assert.equal(id, uuid); calls.push({ method: "update", data }); return Effect.void; },
    deleteMovement: (owner, id) => { assert.equal(owner, uuid); assert.equal(id, uuid); calls.push({ method: "delete", data: null }); return Effect.void; },
    settle: (owner, id, splits) => { assert.equal(owner, uuid); assert.equal(id, uuid); calls.push({ method: "settle", data: splits }); return Effect.void; },
  };
  const transactions = { findById: () => Effect.succeed(movement) } as unknown as typeof TransactionRepository.Service;
  const run = ((data: { user: typeof user | null }, program: Effect.Effect<unknown, unknown, CurrentUser | LedgerRepository | TransactionRepository>) =>
    data.user ? program.pipe(Effect.provideService(CurrentUser, data.user), Effect.provideService(LedgerRepository, repo), Effect.provideService(TransactionRepository, transactions))
      : Effect.fail(new UnauthorizedError())) as typeof runProtected;
  const app = express();
  app.use(express.json());
  app.use((_req, res, next) => { res.locals.requestId = "ledger-test"; res.locals.user = user; next(); });
  app.use("/debts", createSourceRouter("debt", run));
  app.use("/incomes", createSourceRouter("income", run));
  app.use("/transactions", createTransactionRouter(run));
  app.use(errorMiddleware);
  const server = app.listen(0, "127.0.0.1");
  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const { port } = server.address() as AddressInfo;
    const request = async (method: string, path: string, body: unknown) => {
      const response = await fetch(`http://127.0.0.1:${port}${path}`, { method,
        headers: { origin: "http://localhost:5173", "content-type": "application/json" }, body: JSON.stringify(body) });
      return { status: response.status, body: await response.json() as Record<string, unknown> };
    };
    const created = await request("POST", "/debts", { name: "Rent", amount: "850", account_id: uuid });
    assert.equal(created.status, 200);
    Schema.decodeUnknownSync(SourceDto)(created.body);
    assert.equal(calls.at(-1)?.method, "debt");
    assert.equal((calls.at(-1)?.data as { is_active: boolean }).is_active, true);
    assert.equal((await request("PATCH", `/debts/${uuid}`, { amount: "900" })).status, 200);
    assert.deepEqual(calls.at(-1)?.data, { amount: "900" });
    assert.equal((await request("POST", `/incomes/${uuid}/accrue`, { amount: "1000" })).status, 200);
    assert.equal(calls.at(-1)?.method, "accrue-income");
    const splits = [{ account_id: uuid, amount: "850", state: "Completed" }];
    assert.equal((await request("POST", "/transactions", { type: "expense", amount: "850", splits })).status, 200);
    const destination = "00000000-0000-4000-8000-000000000099";
    assert.equal((await request("POST", "/transactions", { type: "transfer", amount: "100", from_account_id: uuid, splits: [{ account_id: destination, amount: "100" }] })).status, 200);
    assert.deepEqual(calls.at(-1), { method: "transfer", data: { type: "transfer", amount: "100", description: null, from_account_id: uuid,
      splits: [{ account_id: destination, amount: "100", budget_id: null, state: "Completed" }] } });
    assert.equal((await request("PUT", `/transactions/${uuid}/splits`, { splits })).status, 200);
    assert.equal(calls.at(-1)?.method, "settle");
    const edit = { type: "expense", amount: "850", splits, date: "2026-01-31" };
    assert.equal((await request("PUT", `/transactions/${uuid}`, edit)).status, 200);
    assert.equal((calls.at(-1)?.data as { date: string }).date, "2026-01-31");
    assert.deepEqual((await request("DELETE", `/transactions/${uuid}`, {})).body, { deleted: true });
    assert.equal(calls.at(-1)?.method, "delete");
    planned = true;
    const plan = { amount: null, stay: [], transfers: [{ account_id: destination, amount: "0", goals: [] }], budgets: [] };
    assert.equal((await request("PUT", `/incomes/${uuid}/plan`, plan)).status, 200);
    assert.deepEqual(calls.at(-1), { method: "plan", data: plan });
    Schema.decodeUnknownSync(SourceDto)((await request("POST", `/incomes/${uuid}/plan/movements`, {})).body);
    assert.equal((await request("DELETE", `/incomes/${uuid}/plan/movements`, {})).status, 200);
    assert.deepEqual(calls.slice(-2).map(({ method }) => method), ["plan-create", "plan-delete"]);
    // Only incomes are shared out.
    assert.equal((await fetch(`http://127.0.0.1:${port}/debts/${uuid}/plan/movements`, { method: "POST", headers: { origin: "http://localhost:5173" } })).status, 404);
    planned = false;
    const before = calls.length;
    for (const [method, path, body] of [
      ["POST", "/transactions", { type: "expense", amount: "849", splits }],
      ["POST", "/transactions", { type: "Fixed_income", amount: "850", splits }],
      ["POST", "/transactions", { type: "transfer", amount: "100", from_account_id: uuid, splits: [{ account_id: uuid, amount: "100" }] }],
      ["POST", "/transactions", { type: "transfer", amount: "100", from_account_id: uuid, to_account_id: destination }],
      ["POST", "/transactions", { type: "expense", amount: "850", splits, debt_id: uuid }],
      ["POST", "/transactions", { type: "income", amount: "850", splits, income_id: uuid }],
      ["POST", "/transactions", { type: "transfer", amount: "100", from_account_id: uuid, to_account_id: destination, category_id: uuid }],
      ["PUT", `/transactions/${uuid}`, { ...edit, date: "2999-01-01" }],
      ["PUT", `/transactions/${uuid}`, { ...edit, date: "2026-02-30" }],
      ["PUT", `/transactions/${uuid}`, { ...edit, debt_id: uuid }],
      ["DELETE", "/transactions/not-a-uuid", {}],
      ["PUT", `/incomes/${uuid}/plan`, { ...plan, amount: "0" }],
      ["PUT", `/incomes/${uuid}/plan`, { ...plan, month: null }],
      ["POST", "/incomes", { name: "Salary", amount: "1", account_id: uuid, capital: "1" }],
      ["PATCH", `/debts/${uuid}`, {}], ["POST", "/debts/not-a-uuid/accrue", {}],
    ] as const) assert.equal((await request(method, path, body)).status, 400);
    assert.equal(calls.length, before);
    // A maturity debt has no quota; the list takes a month; history is per kind.
    assert.equal((await request("POST", "/debts", { name: "Loan", account_id: uuid, payment_type: "maturity", capital: "6000", interest_rate: "2", time_limit: "2028-07-15T00:00:00Z" })).status, 200);
    assert.equal((calls.at(-1)?.data as { amount: unknown }).amount, null);
    const get = async (path: string) => { const response = await fetch(`http://127.0.0.1:${port}${path}`); return { status: response.status, body: await response.json() as Record<string, unknown> }; };
    assert.equal((await get("/debts?month=2026-11")).status, 200);
    assert.equal(months.at(-1), "2026-11");
    assert.equal((await get("/debts?month=2026-13")).status, 400);
    assert.equal((await get("/debts?year=2026")).status, 400);
    const history = await get(`/debts/${uuid}/history`);
    assert.equal(history.status, 200);
    Schema.decodeUnknownSync(SourceHistory)(history.body);
    assert.deepEqual(history.body, { id: uuid, points: [{ month: "2026-12", accrued: "850.00", settled: "0.00", interest: "0.00" }] });
    // The fake repository owns no income with that id: asking for it through the other kind is not found.
    assert.equal((await get(`/incomes/${uuid}/history`)).status, 404);
    assert.equal((await get("/debts/not-a-uuid/history")).status, 400);
    const missing = await request("DELETE", `/debts/${uuid}`, {});
    assert.equal(missing.status, 404);
    assert.deepEqual(missing.body, { error: { code: "SourceNotFound", requestId: "ledger-test" } });
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
