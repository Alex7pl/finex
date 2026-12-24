import assert from "node:assert/strict";
import test from "node:test";
import { failure, runner } from "../commands.fixtures.test-support.js";
import {
  accountId,
  dashboardFixture,
  destinationId,
} from "../dashboard/dashboard.fixtures.test-support.js";
import type { TransactionDetail } from "../transactions/transactions.schema.js";
import { movementsCommands } from "./movements.commands.js";

const movementId = "00000000-0000-4000-8000-000000000070";
const budgetId = "00000000-0000-4000-8000-000000000071";
const categoryId = "00000000-0000-4000-8000-000000000072";
const path = `/transactions/${movementId}`;
const account = { id: accountId, name: "Principal", color: null };
const movement: TransactionDetail = {
  ...dashboardFixture.transactions.items[0]!,
  id: movementId, type: "expense", kind: "expense", amount: "-100.00", is_internal_transfer: false,
  from_account: null, state: "Mixed", effects: [],
  splits: [
    { id: "00000000-0000-4000-8000-000000000081", account, amount: "-60.00", state: "Completed", budget: null },
    { id: "00000000-0000-4000-8000-000000000082", account: { ...account, id: destinationId }, amount: "-40.00",
      state: "Pending", budget: { id: budgetId, name: "Ocio", direction: "spending" } },
  ],
};
const category = { id: categoryId, name: "Mascotas", kind: "expense" as const, emoji: null, color: null,
  created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" };

test("accepting a pending line resends every line with its budget and only changes that one", async () => {
  const { calls, run } = runner(() => movement);
  const settle = (fields: Record<string, string>) =>
    run(movementsCommands.settle, { movement_id: movementId, line_id: movement.splits[1]!.id, ...fields });
  assert.deepEqual(await settle({}), { ok: true, message: "Marcado como pagado." });
  assert.deepEqual(calls, [["GET", path], ["PUT", `${path}/splits`, { splits: [
    { account_id: accountId, amount: "60.00", state: "Completed", budget_id: null },
    { account_id: destinationId, amount: "40.00", state: "Completed", budget_id: budgetId },
  ] }]]);
  // A line that is already completed is not sent again.
  assert.equal((await settle({ line_id: movement.splits[0]!.id })).ok, false);
  assert.equal((await settle({ movement_id: "nope" })).ok, false);
  assert.equal(calls.length, 3);
});

test("money that arrives at an account is settled whole, whatever its lines count towards", async () => {
  const [first, second] = movement.splits;
  const waiting = { ...second!, amount: "40.00" };
  const states = async (kind: "income" | "transfer", fields: Record<string, string>) => {
    const { calls, run } = runner(() => ({ ...movement, type: kind, kind, state: "Pending",
      splits: [waiting, { ...waiting, id: movementId, budget: null }, { ...first!, amount: "60.00", state: "Pending" }] }));
    const { message } = await run(movementsCommands.settle, { movement_id: movementId, ...fields });
    const body = calls[1]![2] as { splits: { state: string }[] };
    return [message, ...body.splits.map((line) => line.state)];
  };
  assert.deepEqual(await states("income", { line_id: second!.id }), ["Marcado como cobrado.", "Completed", "Completed", "Pending"]);
  assert.deepEqual(await states("transfer", {}), ["Marcado como hecho.", "Completed", "Completed", "Completed"]);
});

test("creating a movement validates the draft before calling the API and explains its failures", async () => {
  let status = 0;
  const { calls, run } = runner(() => {
    if (status) throw failure(status);
    return movement;
  });
  const draft = { type: "expense", date: "2026-10-19", total: "100", description: "Cena", from: accountId, category: null,
    lines: [{ account: accountId, amount: "70", budget: budgetId, pending: false },
      { account: destinationId, amount: "", budget: "", pending: true }] };
  const create = (value: unknown) => run(movementsCommands["create-movement"], { draft: JSON.stringify(value) });
  assert.deepEqual(await create(draft), { ok: true, message: "Movimiento guardado." });
  assert.deepEqual(calls, [["POST", "/transactions", {
    type: "expense", date: "2026-10-19", amount: "100.00", description: "Cena", category_id: null, splits: [
      { account_id: accountId, amount: "70.00", budget_id: budgetId, state: "Completed" },
      { account_id: destinationId, amount: "30.00", budget_id: null, state: "Pending" },
    ] }]]);
  for (const invalid of [{ ...draft, total: "50" }, { ...draft, lines: [] }, "garbage"])
    assert.equal((await create(invalid)).ok, false);
  assert.equal(calls.length, 1);
  status = 400;
  const failed = await create(draft);
  assert.equal(!failed.ok && failed.status, 400);
  assert.match(failed.message, /No se pudo guardar/);
});

test("categories are changed, cleared and created; a new one from the detail is assigned in the same step", async () => {
  const { calls, run } = runner((to) => (to === "/categories" ? category : movement));
  const set = (category_id: string) =>
    run(movementsCommands["set-category"], { movement_id: movementId, category_id });
  assert.equal((await set(categoryId)).message, "Categoría cambiada.");
  assert.equal((await set("")).message, "Categoría quitada.");
  assert.equal((await set("nope")).ok, false);
  const create = (fields: Record<string, string>) =>
    run(movementsCommands["create-category"], { name: " Mascotas ", kind: "expense", ...fields });
  assert.deepEqual(await create({}), {
    ok: true, message: "Categoría Mascotas creada.", category: { id: categoryId, name: "Mascotas" },
  });
  await create({ movement_id: movementId });
  const assign = ["PATCH", `${path}/category`, { category_id: categoryId }];
  const added = ["POST", "/categories", { name: "Mascotas", kind: "expense" }];
  assert.deepEqual(calls, [assign, ["PATCH", `${path}/category`, { category_id: null }], added, added, assign]);
  assert.equal((await create({ name: " " })).ok, false);
  assert.equal((await create({ kind: "transfer" })).ok, false);
});

test("a movement is edited and deleted by id, and a debt payment over the limit is explained", async () => {
  let status = 0;
  const { calls, run } = runner(() => {
    if (status) throw failure(status);
    return movement;
  });
  const draft = JSON.stringify({ type: "expense", date: "2026-10-01", total: "20", description: "", from: "", category: null,
    lines: [{ account: accountId, amount: "", budget: "", pending: false }] });
  const edit = (fields = {}) =>
    run(movementsCommands["update-movement"], { movement_id: movementId, draft, ...fields });
  const remove = (id = movementId) => run(movementsCommands["delete-movement"], { movement_id: id });
  assert.equal((await edit()).message, "Cambios guardados.");
  assert.equal((await remove()).message, "Movimiento eliminado.");
  assert.deepEqual(calls.map(([method, to]) => [method, to]), [["PUT", path], ["DELETE", path]]);
  for (const result of [await edit({ movement_id: "nope" }), await edit({ draft: "{}" }), await remove("")])
    assert.equal(result.ok, false);
  assert.equal(calls.length, 2);
  status = 400;
  assert.match((await edit()).message, /no puede superar lo que queda/);
  status = 404;
  assert.equal((await remove()).message, "Ese movimiento ya no existe.");
});

test("a category is renamed and recolored; without a color it keeps its own", async () => {
  const { calls, run } = runner((_path, { body }) => ({ ...category, ...(body as object) }));
  const edit = (fields = {}) => run(movementsCommands["update-category"], {
    category_id: categoryId, name: "Perros", color: "#6b7a5e", ...fields,
  });
  assert.equal((await edit()).message, "Categoría Perros actualizada.");
  await edit({ color: "" });
  const to = `/categories/${categoryId}`;
  assert.deepEqual(calls, [["PATCH", to, { name: "Perros", color: "#6b7a5e" }], ["PATCH", to, { name: "Perros" }]]);
  for (const invalid of [{ name: " " }, { color: "red" }, { category_id: "nope" }])
    assert.equal((await edit(invalid)).ok, false);
  assert.equal(calls.length, 2);
});
