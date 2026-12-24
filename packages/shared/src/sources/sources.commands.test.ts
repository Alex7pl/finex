import assert from "node:assert/strict";
import test from "node:test";
import { failure, runner } from "../commands.fixtures.test-support.js";
import { dashboardFixture } from "../dashboard/dashboard.fixtures.test-support.js";
import { plannerCommands, sourcesCommands } from "./sources.commands.js";
import { classes, dividends, mortgage, salary, source } from "./sources.fixtures.test-support.js";

const debt = sourcesCommands("debt");
const income = sourcesCommands("income");
const transaction = dashboardFixture.transactions.items[0]!;
const path = `/debts/${mortgage.id}`;
const loan = {
  name: "Reforma", mode: "quotas", amount: "310", capital: "9000",
  interest_mode: "rate", rate: "6,5", time_limit: "2029-06-30", account_id: salary.account_id,
};

test("a debt is created, edited, paused, deleted and paid through the API", async () => {
  const { calls, run } = runner((to) => (to.endsWith("/accrue") ? transaction : mortgage));
  assert.deepEqual(await run(debt["save-source"], loan), {
    ok: true, message: "Hipoteca: guardada.", id: mortgage.id,
  });
  const id = { source_id: mortgage.id, source_name: "Hipoteca" };
  assert.equal((await run(debt["save-source"], { ...loan, ...id, rate: "3" })).ok, true);
  assert.equal((await run(debt["toggle-source"], { ...id, active: "false" })).message, "Hipoteca, en pausa.");
  assert.match((await run(debt["delete-source"], id)).message, /^Hipoteca: eliminado.* siguen en Movimientos/);
  const payment = { ...id, amount: "742,30", account_id: salary.account_id, state: "Pending" };
  assert.equal((await run(debt.accrue, payment)).message, "Registrado como pendiente.");
  const body = {
    name: "Reforma", amount: "310.00", account_id: salary.account_id, category_id: null, capital: "9000.00",
    interests: null, time_limit: "2029-06-30T12:00:00.000Z", payment_type: "installments", interest_rate: "6.5",
  };
  assert.deepEqual(calls, [
    ["POST", "/debts", { ...body, is_active: true }],
    ["PATCH", path, { ...body, interest_rate: "3" }],
    ["PATCH", path, { is_active: false }],
    ["DELETE", path],
    ["POST", `${path}/accrue`, { amount: "742.30", splits: [{ account_id: salary.account_id, amount: "742.30", state: "Pending" }] }],
  ]);
});

test("bad input never reaches the API and its errors are explained", async () => {
  const { calls, run } = runner(() => mortgage);
  const payment = { source_id: mortgage.id, amount: "400", account_id: salary.account_id };
  for (const [command, fields, expected] of [
    [debt["save-source"], { ...loan, capital: "10000", rate: "6", amount: "50" }, /intereses del primer mes/],
    [debt["save-source"], { ...loan, mode: "end", time_limit: "" }, /fecha futura/],
    [debt["save-source"], { ...loan, source_id: "nope" }, /Ya no existe/],
    [debt["delete-source"], { source_id: "nope" }, /Ya no existe/],
    [debt.accrue, { ...payment, amount: "0" }, /mayor que cero/],
  ] as const) {
    const result = await run(command, fields);
    assert.equal(!result.ok && result.status, 400);
    assert.match(result.message, expected);
  }
  assert.deepEqual(calls, []);
  const failing = (status: number) => runner(() => { throw failure(status); }).run(debt.accrue, payment);
  assert.match((await failing(400)).message, /no puede superar lo que queda/);
  await assert.rejects(failing(500));
});

test("whole month: registers as settled only what is active and not registered, and names what failed", async () => {
  const todo = source(50, "income", "Pensión", "500.00");
  const month = (status: number, refused: string | null) => {
    const { calls, run } = runner((to) => {
      if (to === "/incomes?month=2026-12") return { items: [salary, dividends, classes, todo] };
      if (refused && to.includes(refused)) throw failure(status);
      return transaction;
    });
    return run(income["accrue-month"], {}).then((result) => ({ result, calls }));
  };
  const all = await month(0, null);
  assert.deepEqual(all.result, { ok: true, message: "Mes registrado: 2." });
  // The settled salary and the paused one are left as they were.
  assert.deepEqual(all.calls.slice(1), [
    ["POST", `/incomes/${dividends.id}/accrue`, { amount: "95.00", splits: [{ account_id: dividends.account_id, amount: "95.00", state: "Completed" }] }],
    ["POST", `/incomes/${todo.id}/accrue`, { amount: "500.00", splits: [{ account_id: todo.account_id, amount: "500.00", state: "Completed" }] }],
  ]);
  const partial = await month(400, dividends.id);
  assert.deepEqual(partial.result, {
    ok: false, status: 400, message: "Registrados 1. No se pudo registrar: Dividendos.",
  });
  // An expired session stops the whole month.
  await assert.rejects(month(401, dividends.id));
});

test("planner: a plan is saved quietly, creates its movements after saving and is undone", async () => {
  const { calls, run } = runner(() => salary);
  const plan = { amount: null, stay: [], transfers: [{ account_id: mortgage.id, amount: "400.00", goals: [] }], budgets: [] };
  const fields = { source_id: salary.id, plan: JSON.stringify(plan) };
  assert.deepEqual(await run(plannerCommands["save-plan"], fields), { ok: true, message: "" });
  assert.equal((await run(plannerCommands["create-plan"], fields)).ok, true);
  assert.equal((await run(plannerCommands["undo-plan"], fields)).ok, true);
  const to = `/incomes/${salary.id}/plan`;
  assert.deepEqual(calls, [["PUT", to, plan], ["PUT", to, plan], ["POST", `${to}/movements`], ["DELETE", `${to}/movements`]]);
  for (const bad of [{ plan: "{}" }, { plan: "nope" }, { source_id: "nope" }])
    assert.equal((await run(plannerCommands["create-plan"], { ...fields, ...bad })).ok, false);
  assert.equal(calls.length, 4);
  // Lo que se espera este mes es lo que se registra de una vez.
  const variable = { ...dividends, plan: { ...plan, month: { amount: "120.50", income: null, transfers: [] } } };
  const month = runner((path) => (path.startsWith("/incomes?") ? { items: [variable] } : transaction));
  await month.run(income["accrue-month"], {});
  assert.equal((month.calls[1]![2] as { amount: string }).amount, "120.50");
});
