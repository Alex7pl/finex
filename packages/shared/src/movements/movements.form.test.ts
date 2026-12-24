import assert from "node:assert/strict";
import test from "node:test";
import type { SourceDto } from "../ledger/ledger.schema.js";
import type { TransactionDetail } from "../transactions/transactions.schema.js";
import { dashboardFixture } from "../dashboard/dashboard.fixtures.test-support.js";
import {
  addLine,
  changeFrom,
  changeType,
  draftFrom,
  draftOutcome,
  draftProblem,
  editedBalances,
  editedDebt,
  lineAmounts,
  movementPayload,
  newDraft,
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
  type: "expense", date: "2026-10-19", total: "100", description: " Cena ", from: a, category: null,
  lines: [line(a, "70", c, true), line(b)],
};

test("the last line takes what is left and the payload matches the API", () => {
  assert.deepEqual(lineAmounts(expense), [7000n, 3000n]);
  const result = movementPayload(expense);
  assert.deepEqual(result, {
    ok: true,
    payload: {
      type: "expense", date: "2026-10-19", amount: "100.00", description: "Cena", category_id: null,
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
  assert.match(bad({ date: "" }), /Elige la fecha/);
  assert.match(bad({ date: "2999-01-01" }), /no puede ser futura/);
});

test("a transfer has one origin, other destinations and no category; its lines may wait and share an account", () => {
  const transfer: MovementDraft = {
    type: "transfer", date: "2026-10-19", total: "500,00", description: "", from: a, category: null,
    lines: [line(b, "300", c, true), line(c)],
  };
  assert.deepEqual(movementPayload(transfer), {
    ok: true,
    payload: {
      type: "transfer", date: "2026-10-19", amount: "500.00", description: null, from_account_id: a,
      splits: [
        { account_id: b, amount: "300.00", budget_id: c, state: "Pending" },
        { account_id: c, amount: "200.00", budget_id: null, state: "Completed" },
      ],
    },
  });
  assert.equal(movementPayload({ ...transfer, lines: [line(b, "300", c), line(b)] }).ok, true);
  assert.equal(movementPayload({ ...transfer, lines: [line(a, "300"), line(b)] }).ok, false);
  assert.equal(movementPayload({ ...transfer, from: "" }).ok, false);
});

test("a malformed draft is refused", () => {
  for (const raw of ["", "{}", "[]", JSON.stringify({ ...expense, type: "loan" }),
    JSON.stringify({ ...expense, lines: [{ account: a }] }), JSON.stringify({ ...expense, category: 3 })])
    assert.equal(parseDraft(raw), null, raw);
});

const account = (id: string) => ({ id, name: id === a ? "Principal" : "Ahorro", color: null });
const stored: TransactionDetail = {
  ...dashboardFixture.transactions.items[0]!,
  type: "expense", kind: "expense", amount: "-1300.50", description: "Compra", from_account: null, category_id: null,
  // Madrid ya está en el día siguiente.
  created_at: "2026-07-14T22:30:00Z", is_internal_transfer: false, interest_amount: null, effects: [],
  splits: [
    { id: c, account: account(a), amount: "1000.00", state: "Completed", budget: null },
    { id: b, account: account(b), amount: "300.50", state: "Pending", budget: { id: c, name: "Ocio", direction: "spending" } },
  ],
};
const accounts = [a, b, c].map((id) => ({ ...dashboardFixture.accounts[0]!, id, balance: "500.00" }));

test("a stored movement fills the form and comes back unchanged", () => {
  const draft = draftFrom(stored);
  assert.equal(draft.date, "2026-07-15");
  assert.deepEqual(movementPayload(draft), {
    ok: true,
    payload: {
      type: "expense", date: "2026-07-15", amount: "1300.50", description: "Compra", category_id: null,
      splits: [
        { account_id: a, amount: "1000.00", budget_id: null, state: "Completed" },
        { account_id: b, amount: "300.50", budget_id: c, state: "Pending" },
      ],
    },
  });
  assert.deepEqual(editedBalances(stored, draft, accounts).map((item) => item.change), [0n, 0n]);
});

test("edited balances undo the old lines and apply the new ones, leaving pending ones out", () => {
  const changes = (movement: TransactionDetail, draft: MovementDraft) =>
    editedBalances(movement, draft, accounts).map((item) => [item.account.id, item.balance]);
  const draft = draftFrom(stored);
  // Paying the pending line and moving the first one to another account.
  assert.deepEqual(
    changes(stored, { ...draft, lines: [{ ...draft.lines[0]!, account: c }, { ...draft.lines[1]!, pending: false }] }),
    [[a, "1500.00"], [b, "199.50"], [c, "-500.00"]],
  );
  const transfer: TransactionDetail = { ...stored, type: "transfer", kind: "transfer", amount: "100.00", from_account: account(a),
    splits: [{ id: c, account: account(b), amount: "100.00", state: "Completed", budget: null }] };
  assert.deepEqual(changes(transfer, { ...draftFrom(transfer), total: "150" }), [[a, "450.00"], [b, "550.00"]]);
  assert.deepEqual(changes(stored, { ...draft, total: "" }), []);
});

test("editing a debt payment keeps its interest and stops at what is left", () => {
  const payment: TransactionDetail = { ...stored, amount: "312.40", interest_amount: "41.20",
    splits: [{ id: c, account: account(a), amount: "312.40", state: "Completed", budget: null }] };
  const loan = { interest_rate: "6.00", payment_type: "installments", remaining_amount: "6480.00", payoff_amount: "6512.40" } as SourceDto;
  const edit = (total: string, debt = loan) => editedDebt(payment, debt, { ...draftFrom(payment), total });
  assert.deepEqual(edit("350"), { ok: true, left: "6442.40" });
  assert.deepEqual(edit("6792,40"), { ok: true, left: "0.00" });
  for (const [total, message] of [["6792,41", /Como mucho, 6\.?792,40 €/], ["41,19", /41,20 €/]] as const) {
    const result = edit(total);
    assert.ok(!result.ok && message.test(result.message), total);
  }
  // Without a rate the limit is what is not registered yet; an open-ended debt has none.
  const fixed = { ...loan, interest_rate: null, remaining_amount: "100.00", payoff_amount: "60.00" };
  assert.deepEqual(edit("372,40", fixed), { ok: true, left: "40.00" });
  assert.equal(edit("372,41", fixed).ok, false);
  assert.deepEqual(edit("9000", { ...loan, remaining_amount: null }), { ok: true, left: null });
});

const ids = [{ id: a }, { id: b }, { id: c }];
const { budgets, goals } = dashboardFixture;

test("a new draft starts on the first account and changing its type drops what does not fit", () => {
  const start = newDraft(ids, { budget: budgets[0]!.id });
  assert.deepEqual([start.type, start.from, start.lines], ["expense", a, [line(a, "", budgets[0]!.id)]]);
  const pending = { ...start, category: c, lines: [{ ...start.lines[0]!, pending: true }] };
  const income = changeType(pending, "income", ids, [...budgets, ...goals]);
  assert.deepEqual([income.category, income.lines], [null, [line(a, "", "", true)]]);
  const saving = { ...pending, lines: [line(a, "", goals[0]!.id, true)] };
  const transfer = changeType(saving, "transfer", ids, [...budgets, ...goals]);
  assert.deepEqual(transfer.lines, [line(b, "", goals[0]!.id, true)]);
  assert.equal(newDraft([]).from, "");
});

test("a transfer never comes back to its origin, and its lines start on accounts without one", () => {
  let draft = changeType(newDraft(ids), "transfer", ids, []);
  draft = addLine(draft, ids);
  assert.deepEqual(draft.lines.map((item) => item.account), [b, c]);
  assert.deepEqual(changeFrom(draft, b, ids).lines.map((item) => item.account), [a, c]);
});

test("the form says what is missing, and an edit how the accounts end", () => {
  assert.match(draftProblem(newDraft(ids))!, /importe total/);
  assert.equal(draftProblem(expense), null);
  const movement = { ...dashboardFixture.transactions.items[0]!, effects: [] };
  const draft = { ...draftFrom(movement), total: "70" };
  assert.deepEqual(draftOutcome(draft, dashboardFixture.accounts, movement), [
    { label: "Mi cuenta real quedará en", value: "140,25 €", note: "−10,00 € respecto a ahora", alert: false },
  ]);
});
