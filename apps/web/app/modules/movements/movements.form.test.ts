import assert from "node:assert/strict";
import test from "node:test";
import {
  lineAmounts,
  movementPayload,
  parseDraft,
  type MovementDraft,
} from "./movements.form.js";

const a = "00000000-0000-4000-8000-000000000010";
const b = "00000000-0000-4000-8000-000000000011";
const c = "00000000-0000-4000-8000-000000000012";
const line = (account: string, amount = "", budget = "", pending = false) => ({
  account, amount, budget, pending,
});
const expense: MovementDraft = {
  type: "expense", total: "100", description: " Cena ", from: a, category: null,
  lines: [line(a, "70", c, true), line(b)],
};

test("the last line takes what is left and the payload matches the API", () => {
  assert.deepEqual(lineAmounts(expense), [7000n, 3000n]);
  const result = movementPayload(expense);
  assert.deepEqual(result, {
    ok: true,
    payload: {
      type: "expense", amount: "100.00", description: "Cena", category_id: null,
      splits: [
        { account_id: a, amount: "70.00", budget_id: c, state: "Pending" },
        { account_id: b, amount: "30.00", budget_id: null, state: "Completed" },
      ],
    },
  });
  // The same draft read back from the hidden form field gives the same payload.
  assert.deepEqual(movementPayload(parseDraft(JSON.stringify(expense))!), result);
  assert.deepEqual(lineAmounts({ ...expense, lines: [line(a)] }), [10000n]);
});

test("a movement cannot be saved until the lines add up", () => {
  const bad = (changes: Partial<MovementDraft>) => {
    const result = movementPayload({ ...expense, ...changes });
    assert.equal(result.ok, false, JSON.stringify(changes));
    return result.ok ? "" : result.message;
  };
  assert.match(bad({ total: "" }), /importe total/);
  assert.match(bad({ total: "0" }), /importe total/);
  assert.match(bad({ lines: [line(a, ""), line(b)] }), /cada línea/);
  assert.match(bad({ lines: [line(a, "100"), line(b)] }), /suman más/);
  assert.match(bad({ lines: [line(a, "120"), line(b)] }), /suman más/);
  assert.match(bad({ lines: [line("", "70"), line(b)] }), /cuenta de cada línea/);
  assert.match(bad({ lines: [] }), /al menos una línea/);
  assert.match(bad({ description: "x".repeat(201) }), /200 caracteres/);
  assert.match(bad({ category: "nope" }), /categoría/);
});

test("a transfer has one origin, distinct destinations and no category or pending lines", () => {
  const transfer: MovementDraft = {
    type: "transfer", total: "500,00", description: "", from: a, category: null,
    lines: [line(b, "300", c, true), line(c)],
  };
  assert.deepEqual(movementPayload(transfer), {
    ok: true,
    payload: {
      type: "transfer", amount: "500.00", description: null, from_account_id: a,
      splits: [
        { account_id: b, amount: "300.00", budget_id: c },
        { account_id: c, amount: "200.00", budget_id: null },
      ],
    },
  });
  for (const lines of [[line(a, "300"), line(b)], [line(b, "300"), line(b)]])
    assert.equal(movementPayload({ ...transfer, lines }).ok, false);
  assert.equal(movementPayload({ ...transfer, from: "" }).ok, false);
});

test("a malformed draft is refused", () => {
  for (const raw of ["", "{}", "[]", JSON.stringify({ ...expense, type: "loan" }),
    JSON.stringify({ ...expense, lines: [{ account: a }] }), JSON.stringify({ ...expense, category: 3 })])
    assert.equal(parseDraft(raw), null, raw);
});
