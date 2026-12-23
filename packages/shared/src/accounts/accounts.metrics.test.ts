import assert from "node:assert/strict";
import test from "node:test";
import { accountsSplit, transferPreview } from "./accounts.metrics.js";
import type { UpdatedAccount } from "./accounts.schema.js";

const account = (id: string, balance: string): UpdatedAccount => ({
  id, name: id, color: null, annual_interest_rate: null, interest_payment_rate: null, balance,
});
const main = account("Principal", "300.00");
const savings = account("Ahorro", "100.00");
const card = account("Tarjeta", "-50.00");

test("the split shares what is positive and totals everything", () => {
  const { total, positive, share } = accountsSplit([main, savings, card]);
  assert.equal(total, "350,00 €");
  assert.deepEqual(positive, [main, savings]);
  assert.deepEqual([main, savings, card].map(share), [75, 25, 0]);
  assert.equal(accountsSplit([]).total, "0,00 €");
});

test("the transfer preview offers what fits and says how both accounts end", () => {
  const preview = transferPreview(main, savings, "120,5");
  assert.equal(preview.error, null);
  assert.deepEqual(preview.quick.map((option) => option.label), ["50,00 €", "100,00 €", "250,00 €", "Todo · 300,00 €"]);
  assert.deepEqual(preview.outcome.map((cell) => cell.value), ["179,50 €", "220,50 €"]);
  assert.equal(transferPreview(savings, main, "").quick.length, 2);
  assert.deepEqual(transferPreview(card, main, "").quick, []);
});

test("a transfer needs two accounts and enough money", () => {
  const same = transferPreview(main, main, "10");
  assert.match(same.error!, /cuentas distintas/);
  assert.deepEqual(same.outcome, []);
  const short = transferPreview(savings, main, "100,01");
  assert.equal(short.error, "No hay saldo suficiente en Ahorro.");
  assert.equal(short.outcome[0]?.alert, true);
});
