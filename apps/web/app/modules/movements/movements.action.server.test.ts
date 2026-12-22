import assert from "node:assert/strict";
import test from "node:test";
import type { TransactionDetail } from "@finex/shared/transactions/transactions.schema.js";
import { ApiError } from "@/libs/api-error.js";
import {
  accountId,
  dashboardFixture,
  destinationId,
} from "../dashboard/dashboard.fixtures.test-support.js";
import { createMovementsAction } from "./movements.action.server.js";
import type { MovementsApi } from "./movements.api.server.js";

const movementId = "00000000-0000-4000-8000-000000000070";
const budgetId = "00000000-0000-4000-8000-000000000071";
const categoryId = "00000000-0000-4000-8000-000000000072";
const account = { id: accountId, name: "Principal", color: null };
const movement: TransactionDetail = {
  ...dashboardFixture.transactions.items[0]!,
  id: movementId,
  type: "expense",
  kind: "expense",
  amount: "100.00",
  is_internal_transfer: false,
  from_account: null,
  state: "Mixed",
  effects: [],
  splits: [
    { id: "00000000-0000-4000-8000-000000000081", account, amount: "60.00", state: "Completed", budget: null },
    { id: "00000000-0000-4000-8000-000000000082", account: { ...account, id: destinationId }, amount: "40.00",
      state: "Pending", budget: { id: budgetId, name: "Ocio", direction: "spending" } },
  ],
};
const category = { id: categoryId, name: "Mascotas", kind: "expense" as const, emoji: null, color: null,
  created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" };

const post = (fields: Record<string, string>) =>
  new Request("https://web.example.com/movements", {
    method: "POST",
    headers: { cookie: "session=incoming" },
    body: new URLSearchParams(fields),
  });
const unexpected = async (): Promise<never> => {
  throw new Error("Not expected");
};
const fakeApi = (overrides: Partial<MovementsApi>): MovementsApi => ({
  load: unexpected, getMovement: unexpected, createMovement: unexpected, settle: unexpected,
  setCategory: unexpected, createCategory: unexpected,
  updateMovement: unexpected, deleteMovement: unexpected, updateCategory: unexpected, ...overrides,
});
const body = (response: unknown) => response as { data: Record<string, unknown>; init?: ResponseInit };
const ok = <T,>(data: T, cookie?: string) => ({
  data,
  headers: new Headers(cookie ? { "set-cookie": cookie } : undefined),
});

test("accepting a pending line resends every line with its budget and only changes that one", async () => {
  let sent: unknown;
  let forwarded = "";
  const action = createMovementsAction(fakeApi({
    getMovement: async () => ok(movement, "accessToken=fresh; Path=/"),
    settle: async (request, id, splits) => {
      forwarded = request.headers.get("cookie") ?? "";
      sent = { id, splits };
      return ok(movement);
    },
  }));
  const fields = { intent: "settle", movement_id: movementId, line_id: movement.splits[1]!.id };
  const result = body(await action(post(fields)));
  assert.deepEqual(sent, { id: movementId, splits: [
    { account_id: accountId, amount: "60.00", state: "Completed", budget_id: null },
    { account_id: destinationId, amount: "40.00", state: "Completed", budget_id: budgetId },
  ] });
  assert.match(forwarded, /accessToken=fresh/);
  assert.deepEqual(result.data, { ok: true, intent: "settle", message: "Marcado como pagado." });
  // A line that is already completed is not sent again.
  const again = body(await action(post({ ...fields, line_id: movement.splits[0]!.id })));
  assert.equal(again.data.ok, false);
  assert.equal(body(await action(post({ ...fields, movement_id: "nope" }))).data.ok, false);
});

test("creating a movement validates the draft before calling the API and explains API failures", async () => {
  const sent: unknown[] = [];
  let fail = false;
  const action = createMovementsAction(fakeApi({
    createMovement: async (_request, payload) => {
      if (fail) throw new ApiError(400, "ValidationError", "req", new Headers());
      sent.push(payload);
      return ok(movement);
    },
  }));
  const draft = { type: "expense", date: "2026-10-19", total: "100", description: "Cena", from: accountId, category: null,
    lines: [{ account: accountId, amount: "70", budget: budgetId, pending: false },
      { account: destinationId, amount: "", budget: "", pending: true }] };
  const create = (value: unknown) => action(post({ intent: "create-movement", draft: JSON.stringify(value) }));
  assert.deepEqual(body(await create(draft)).data, { ok: true, intent: "create-movement", message: "Movimiento guardado." });
  assert.deepEqual(sent, [{ type: "expense", date: "2026-10-19", amount: "100.00", description: "Cena", category_id: null, splits: [
    { account_id: accountId, amount: "70.00", budget_id: budgetId, state: "Completed" },
    { account_id: destinationId, amount: "30.00", budget_id: null, state: "Pending" },
  ] }]);
  for (const invalid of [{ ...draft, total: "50" }, { ...draft, lines: [] }, "garbage"])
    assert.equal(body(await create(invalid)).data.ok, false);
  assert.equal(sent.length, 1);
  fail = true;
  const failed = body(await create(draft));
  assert.equal(failed.data.ok, false);
  assert.match(String(failed.data.message), /No se pudo guardar/);
  assert.equal(failed.init?.status, 400);
});

test("categories are changed, cleared and created; a new one from the detail is assigned in the same step", async () => {
  const calls: unknown[] = [];
  const action = createMovementsAction(fakeApi({
    setCategory: async (_request, id, value) => {
      calls.push(["set", id, value]);
      return ok(movement);
    },
    createCategory: async (_request, input) => {
      calls.push(["create", input]);
      return ok(category, "accessToken=new; Path=/");
    },
  }));
  const set = { intent: "set-category", movement_id: movementId };
  assert.equal(body(await action(post({ ...set, category_id: categoryId }))).data.message, "Categoría cambiada.");
  assert.equal(body(await action(post({ ...set, category_id: "" }))).data.message, "Categoría quitada.");
  assert.equal(body(await action(post({ ...set, category_id: "nope" }))).data.ok, false);
  const create = { intent: "create-category", name: " Mascotas ", kind: "expense" };
  const fromDialog = body(await action(post(create)));
  assert.deepEqual(fromDialog.data, { ok: true, intent: "create-category", message: "Categoría Mascotas creada.",
    category: { id: categoryId, name: "Mascotas" } });
  assert.match(new Headers(fromDialog.init?.headers).getSetCookie().join(), /accessToken=new/);
  await action(post({ ...create, movement_id: movementId }));
  assert.deepEqual(calls, [
    ["set", movementId, categoryId], ["set", movementId, null],
    ["create", { name: "Mascotas", kind: "expense" }],
    ["create", { name: "Mascotas", kind: "expense" }], ["set", movementId, categoryId],
  ]);
  for (const invalid of [{ ...create, name: " " }, { ...create, kind: "transfer" }])
    assert.equal(body(await action(post(invalid))).data.ok, false);
  await assert.rejects(action(post({ intent: "delete-everything" })), ApiError);
});

test("a movement is edited and deleted by id, and a debt payment over the limit is explained", async () => {
  const calls: unknown[] = [];
  let status = 0;
  const action = createMovementsAction(fakeApi({
    updateMovement: async (_request, id, payload) => {
      if (status) throw new ApiError(status, "Error", "req", new Headers());
      calls.push([id, payload.amount, payload.date]);
      return ok(movement);
    },
    deleteMovement: async (_request, id) => {
      if (status) throw new ApiError(status, "Error", "req", new Headers());
      calls.push(["delete", id]);
      return { headers: new Headers() };
    },
  }));
  const draft = JSON.stringify({ type: "expense", date: "2026-10-01", total: "20", description: "", from: "", category: null,
    lines: [{ account: accountId, amount: "", budget: "", pending: false }] });
  const edit = { intent: "update-movement", movement_id: movementId, draft };
  const remove = { intent: "delete-movement", movement_id: movementId };
  assert.equal(body(await action(post(edit))).data.message, "Cambios guardados.");
  assert.equal(body(await action(post(remove))).data.message, "Movimiento eliminado.");
  assert.deepEqual(calls, [[movementId, "20.00", "2026-10-01"], ["delete", movementId]]);
  for (const invalid of [{ ...edit, movement_id: "nope" }, { ...edit, draft: "{}" }, { ...remove, movement_id: "" }])
    assert.equal(body(await action(post(invalid))).data.ok, false);
  assert.equal(calls.length, 2);
  status = 400;
  assert.match(String(body(await action(post(edit))).data.message), /no puede superar lo que queda/);
  status = 404;
  assert.match(String(body(await action(post(remove))).data.message), /ya no existe/);
});

test("a category is renamed and recolored; without a color it keeps its own", async () => {
  const sent: unknown[] = [];
  const action = createMovementsAction(fakeApi({
    updateCategory: async (_request, id, input) => {
      sent.push([id, input]);
      return ok({ ...category, ...input });
    },
  }));
  const fields = { intent: "update-category", category_id: categoryId, name: "Perros", color: "#6b7a5e" };
  assert.equal(body(await action(post(fields))).data.message, "Categoría Perros actualizada.");
  await action(post({ ...fields, color: "" }));
  assert.deepEqual(sent, [[categoryId, { name: "Perros", color: "#6b7a5e" }], [categoryId, { name: "Perros" }]]);
  for (const invalid of [{ name: " " }, { color: "red" }, { category_id: "nope" }])
    assert.equal(body(await action(post({ ...fields, ...invalid }))).data.ok, false);
  assert.equal(sent.length, 2);
});
