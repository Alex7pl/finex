import assert from "node:assert/strict";
import test from "node:test";
import { failure, runner } from "../commands.fixtures.test-support.js";
import { planningCommands } from "./planning.commands.js";
import { emergency, groceries, laptop } from "./planning.fixtures.test-support.js";
import { resetNote } from "./planning.copy.js";
import { parseCreateForm } from "./planning.form.js";
import { limitOutcome } from "./planning.metrics.js";

const goals = planningCommands("saving");
const budgets = planningCommands("spending");

test("create form: a goal never resets, a budget needs a period", () => {
  const form = (fields: Record<string, string>) => new Map(Object.entries(fields));
  assert.deepEqual(parseCreateForm("saving", form({ name: " Coche ", limit: "8.000", period: "monthly" })), {
    ok: true,
    body: { name: "Coche", direction: "saving", limit: "8000.00", period: null },
  });
  assert.deepEqual(parseCreateForm("spending", form({ name: "Ocio", limit: "120,5", period: "quarterly" })), {
    ok: true,
    body: { name: "Ocio", direction: "spending", limit: "120.50", period: "quarterly" },
  });
  for (const [direction, fields] of [
    ["saving", { name: "", limit: "10" }],
    ["saving", { name: "x".repeat(61), limit: "10" }],
    ["saving", { name: "Coche", limit: "0" }],
    ["saving", { name: "Coche", limit: "abc" }],
    ["spending", { name: "Ocio", limit: "10" }],
    ["spending", { name: "Ocio", limit: "10", period: "never" }],
  ] as const)
    assert.equal(parseCreateForm(direction, form(fields)).ok, false, JSON.stringify(fields));
});

test("budgets and goals are created and deleted, and the new one comes back to stay selected", async () => {
  const { calls, run } = runner((_path, { body }) => (body ? { ...emergency, name: "Coche" } : true));
  assert.deepEqual(await run(goals["create-budget"], { name: "Coche", limit: "8000" }), {
    ok: true, message: "Coche creado.", id: emergency.id,
  });
  assert.deepEqual(await run(goals["delete-budget"], { budget_id: laptop.id, budget_name: "Portátil nuevo" }), {
    ok: true, message: "Portátil nuevo eliminado.",
  });
  assert.deepEqual(calls, [
    ["POST", "/budgets", { name: "Coche", direction: "saving", limit: "8000.00", period: null }],
    ["DELETE", `/budgets/${laptop.id}`],
  ]);
});

test("bad input never reaches the API and a deleted budget is explained", async () => {
  const quiet = runner(() => emergency);
  for (const result of [
    await quiet.run(goals["create-budget"], { name: "Coche", limit: "0" }),
    await quiet.run(budgets["create-budget"], { name: "Ocio", limit: "100" }),
    await quiet.run(goals["delete-budget"], { budget_id: "nope" }),
  ])
    assert.equal(!result.ok && result.status, 400);
  assert.deepEqual(quiet.calls, []);
  const lost = runner(() => { throw failure(404); });
  assert.deepEqual(await lost.run(goals["delete-budget"], { budget_id: laptop.id }), {
    ok: false, message: "Ya no existe.", status: 404,
  });
});

test("editing sends the period only for a spending budget and explains a missing one", async () => {
  const { calls, run } = runner((_path, { body }) => ({ ...groceries, name: (body as { name: string }).name }));
  const fields = { budget_id: laptop.id, name: "Portátil", limit: "1.300,50" };
  assert.deepEqual(await run(goals["update-budget"], fields), {
    ok: true, message: "Portátil actualizado.", id: laptop.id,
  });
  const edit = (changes: Record<string, string>) => run(budgets["update-budget"], { ...fields, ...changes });
  await edit({ period: "yearly" });
  const path = `/budgets/${laptop.id}`;
  assert.deepEqual(calls, [
    ["PATCH", path, { name: "Portátil", limit: "1300.50" }],
    ["PATCH", path, { name: "Portátil", limit: "1300.50", period: "yearly" }],
  ]);
  await edit({ period: "monthly", period_anchor: "2026-11-25" });
  assert.deepEqual(calls.pop(), ["PATCH", path, { name: "Portátil", limit: "1300.50", period: "monthly", period_anchor: "2026-11-25" }]);
  assert.equal((await edit({ period: "monthly", period_anchor: "25/11" })).ok, false);
  assert.equal((await edit({})).ok, false);
  assert.equal((await edit({ period: "yearly", budget_id: "nope" })).ok, false);
  assert.equal(calls.length, 2);
});

test("resetting counts from today in Madrid, one budget or all of them", async () => {
  const { calls, run } = runner((path) => (path === "/budgets/reset" ? { reset: 2 } : groceries));
  assert.deepEqual(await run(budgets["reset-budget"], { budget_id: groceries.id }), {
    ok: true, message: "Supermercado reiniciado.", id: groceries.id,
  });
  assert.equal((await run(budgets["reset-budgets"], {})).ok, true);
  assert.equal((await run(budgets["reset-budget"], { budget_id: "nope" })).ok, false);
  assert.equal(calls.length, 2);
  assert.match((calls[0]![2] as { period_anchor: string }).period_anchor, /^\d{4}-\d{2}-\d{2}$/);
  assert.deepEqual(calls[1]!.slice(0, 2), ["POST", "/budgets/reset"]);
});

test("the form says when a budget starts again", () => {
  assert.equal(resetNote("monthly", "2026-01-01"), "Se reinicia el día 1 de cada mes.");
  assert.equal(resetNote("monthly", "2026-01-31"), "Se reinicia el día 31 de cada mes, o el último si el mes es más corto.");
  assert.equal(resetNote("quarterly", "2026-11-25"), "Se reinicia cada tres meses, contando desde el 25 de noviembre.");
  assert.equal(resetNote("yearly", "2026-11-25"), "Se reinicia cada año, el 25 de noviembre.");
  assert.equal(resetNote("monthly", ""), "");
});

test("the outcome of a new amount says what is left, what is missing or that it is done", () => {
  const goal = { ...laptop, current: "500.00" };
  const cap = { ...groceries, current: "300.00" };
  const outcome = (budget: typeof goal, limit: string) => {
    const { label, value, alert } = limitOutcome(budget, limit);
    return [label, value, alert];
  };
  assert.deepEqual(outcome(goal, "800.00"), ["Al guardar te faltarán", "300,00 €", false]);
  assert.deepEqual(outcome(goal, "500.00"), ["Al guardar lo habrás completado", "500,00 €", false]);
  assert.deepEqual(outcome(cap, "350.00"), ["Al guardar te quedarán", "50,00 €", false]);
  assert.deepEqual(outcome(cap, "250.00"), ["Al guardar te habrás pasado", "50,00 €", true]);
});
