import assert from "node:assert/strict";
import test from "node:test";
import { failure, runner } from "../commands.fixtures.test-support.js";
import {
  accountId,
  dashboardFixture,
  destinationId,
} from "../dashboard/dashboard.fixtures.test-support.js";
import { accountsCommands } from "./accounts.commands.js";

const account = dashboardFixture.accounts[0]!;
const transfer = dashboardFixture.transactions.items[0]!;

test("creating an account checks the name and the palette before calling the API", async () => {
  const { calls, run } = runner((_path, { body }) => ({ ...account, ...(body as object) }));
  const create = (fields: Record<string, string>) => run(accountsCommands["create-account"], fields);
  assert.deepEqual(await create({ name: " ", color: "#24505a" }), {
    ok: false, status: 400, message: "Ponle a la cuenta un nombre de hasta 60 caracteres.",
  });
  assert.deepEqual(await create({ name: "Viajes", color: "red" }), {
    ok: false, status: 400, message: "Elige uno de los colores.",
  });
  assert.deepEqual(calls, []);
  assert.deepEqual(await create({ name: " Viajes ", color: "#b38a4e" }), { ok: true, message: "Viajes creada." });
  assert.deepEqual(calls, [["POST", "/accounts", { name: "Viajes", color: "#b38a4e" }]]);
});

test("editing an account sends its name and color, and keeps a color outside the palette", async () => {
  const { calls, run } = runner((_path, { body }) => ({ ...account, ...(body as object) }));
  const fields = { account_id: accountId, name: " Nómina ", color: "#b38a4e" };
  const edit = (changes = {}) => run(accountsCommands["update-account"], { ...fields, ...changes });
  assert.deepEqual(await edit(), { ok: true, message: "Nómina actualizada." });
  await edit({ color: "" });
  const path = `/accounts/${accountId}`;
  assert.deepEqual(calls, [
    ["PATCH", path, { name: "Nómina", color: "#b38a4e" }],
    ["PATCH", path, { name: "Nómina" }],
  ]);
  for (const invalid of [{ name: "" }, { color: "#ffffff" }, { account_id: "nope" }])
    assert.equal((await edit(invalid)).ok, false);
  assert.equal(calls.length, 2);
});

test("a transfer checks accounts, amount and the balance the API gives", async () => {
  const { calls, run } = runner((path) => (path === "/transactions" ? transfer : account));
  const base = { from_account_id: accountId, to_account_id: destinationId };
  const move = (fields: Record<string, string>) => run(accountsCommands.transfer, { ...base, ...fields });
  const message = async (fields: Record<string, string>) => {
    const result = await move(fields);
    assert.equal(result.ok, false);
    return result.message;
  };
  assert.match(await message({ to_account_id: accountId, amount: "10" }), /distintas/);
  assert.match(await message({ amount: "0,00" }), /mayor que cero/);
  assert.match(await message({ amount: "10", description: "x".repeat(201) }), /200 caracteres/);
  assert.equal(calls.length, 0);
  assert.equal(await message({ amount: "150,26" }), "No hay saldo suficiente en Mi cuenta real: tiene 150,25 €.");
  assert.deepEqual(await move({ amount: "100,5", description: " Ahorro " }), {
    ok: true, message: "100,50 € movidos a Destino real.",
  });
  assert.deepEqual(calls.at(-1), ["POST", "/transactions", {
    type: "transfer", amount: "100.50", description: "Ahorro", from_account_id: accountId,
    splits: [{ account_id: destinationId, amount: "100.50" }],
  }]);
});

test("deleting explains an account in use and leaves unexpected errors to the caller", async () => {
  const fields = { account_id: accountId, account_name: "Mi cuenta real" };
  const remove = (status?: number) => {
    const { calls, run } = runner(() => {
      if (status) throw failure(status);
      return true;
    });
    return run(accountsCommands["delete-account"], fields).then((result) => ({ result, calls }));
  };
  const used = (await remove(409)).result;
  assert.equal(!used.ok && used.status, 409);
  assert.match(used.message, /tiene movimientos/);
  await assert.rejects(remove(500));
  const { result, calls } = await remove();
  assert.deepEqual(result, { ok: true, message: "Mi cuenta real eliminada." });
  assert.deepEqual(calls, [["DELETE", `/accounts/${accountId}`]]);
});
