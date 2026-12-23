import assert from "node:assert/strict";
import test from "node:test";
import { accountId, dashboardFixture as data } from "./dashboard.fixtures.test-support.js";
import {
  accountsSummary,
  balanceSummary,
  cashFlowSummary,
  categoriesSummary,
  planningWidget,
  sourcesWidget,
  transactionsSummary,
} from "./dashboard.widgets.js";

test("the balance widget compares with the start of the period and hides the net worth of one account", () => {
  const all = balanceSummary(data);
  assert.equal(all.line, "+50,25 € desde el inicio del periodo");
  assert.deepEqual(all.stats, [
    { label: "Debes", value: "123.197,19 €" },
    { label: "Patrimonio neto", value: "−123.046,94 €" },
  ]);
  const one = balanceSummary({ ...data, filters: { ...data.filters, accountId } });
  assert.equal(one.label, "En Mi cuenta real");
  assert.equal(one.stats, undefined);
});

test("the cash flow widget says the net, its share and the months before", () => {
  const flow = cashFlowSummary(data);
  assert.equal(flow.big, "+50,25 €");
  assert.equal(flow.line, "30,25 € más que en septiembre");
  assert.equal(flow.split?.text, "44,3 % de los ingresos gastado");
  assert.deepEqual(
    flow.bars.map(({ label, text, size, current }) => ({ label, text, size: Math.round(size * 100), current })),
    [
      { label: "sept", text: "20 €", size: 40, current: false },
      { label: "oct", text: "50 €", size: 100, current: true },
    ],
  );
  const quiet = cashFlowSummary({ ...data, monthly: { ...data.monthly, income: "0.00", expenses: "0.00" } });
  assert.equal(quiet.split, null);
  const red = cashFlowSummary({ ...data, monthly: { ...data.monthly, income: "0.00" } });
  assert.equal(red.alert, true);
  assert.equal(red.split?.text, "Gastos sin ingresos en este periodo");
});

test("each list widget says its figure, its state and its rows", () => {
  assert.equal(categoriesSummary(data)?.line, "El 75 % se va en Comida");
  assert.deepEqual(
    categoriesSummary(data)?.rows.map(({ name, shareText }) => [name, shareText]),
    [["🍎 Comida", "75 %"], ["Sin categoría", "25 %"]],
  );
  assert.equal(accountsSummary(data)?.label, "150,25 € en 1 cuenta");
  assert.equal(accountsSummary(data)?.line, "El 100 % está en Mi cuenta real");
  assert.equal(planningWidget("spending", data)?.line, "Todos bajo control");
  assert.equal(planningWidget("saving", data)?.rows[0]?.line, "Faltan 150,00 €");
  assert.equal(sourcesWidget("income", data)?.line, "2140,00 € por cobrar este mes");
  assert.equal(sourcesWidget("debt", data)?.line, "Libre de deudas en ago 2044");
  assert.deepEqual(transactionsSummary(data), {
    label: "En octubre",
    big: "12 movimientos",
    line: "1 transferencia",
    rest: "y 11 más",
  });
});

test("without anything to tell there is no summary", () => {
  const empty = {
    ...data,
    accounts: [],
    budgets: [],
    goals: [],
    incomes: [],
    debts: [],
    monthly: { ...data.monthly, expenses_by_category: [] },
    transactions: { ...data.transactions, items: [], total: 0 },
  };
  assert.equal(accountsSummary(empty), null);
  assert.equal(categoriesSummary(empty), null);
  assert.equal(planningWidget("spending", empty), null);
  assert.equal(planningWidget("saving", empty), null);
  assert.equal(sourcesWidget("income", empty), null);
  assert.equal(sourcesWidget("debt", empty), null);
  assert.equal(transactionsSummary(empty), null);
});
