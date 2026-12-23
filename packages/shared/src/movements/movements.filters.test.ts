import assert from "node:assert/strict";
import test from "node:test";
import {
  apiQuery,
  balanceLabel,
  defaultFilters,
  filterTokens,
  periodStart,
} from "./movements.filters.js";

const a = "00000000-0000-4000-8000-000000000010";
const b = "00000000-0000-4000-8000-000000000011";
const now = new Date("2026-12-19T10:00:00Z");

test("the API query carries the period, the account scope and both pending states", () => {
  const query = apiQuery(
    { ...defaultFilters, q: "luz", kind: "expense", accounts: [a, b], budget: a, category: b,
      state: "pending", min: "1.00", max: "2.00", page: 2, sort: "amount" },
    now,
  );
  assert.deepEqual(Object.fromEntries(query), {
    page: "2", limit: "30", sortBy: "amount", sortOrder: "desc", search: "luz", dateFrom: "2026-09-20",
    kind: "expense", accountId: `${a},${b}`, budgetId: a, categoryId: b, state: "Pending,Mixed",
    minAmount: "1.00", maxAmount: "2.00",
  });
  assert.equal(apiQuery({ ...defaultFilters, state: "completed", period: "all" }, now).get("state"), "Completed");
  assert.equal(apiQuery({ ...defaultFilters, period: "all" }, now).has("dateFrom"), false);
  assert.equal(periodStart("month", now), "2026-12-01");
  assert.equal(periodStart("year", now), "2026-01-01");
  // Madrid is already in the next day when UTC is not.
  assert.equal(periodStart("month", new Date("2026-11-30T23:30:00Z")), "2026-12-01");
});

test("the balance label says which accounts the balance belongs to", () => {
  const accounts = [{ id: a, name: "Ahorros" }, { id: b, name: "Principal" }];
  assert.equal(balanceLabel([], accounts), "Saldo total de tus cuentas");
  assert.equal(balanceLabel([a], accounts), "Saldo de Ahorros");
  assert.equal(balanceLabel([a, b], accounts), "Saldo de las 2 cuentas elegidas");
  // An account that no longer exists is not counted.
  assert.equal(balanceLabel(["gone"], accounts), "Saldo total de tus cuentas");
});

test("each filter has its name and what clears only it; the period is not one of them", () => {
  const names = { accounts: [{ id: a, name: "Principal" }], budgets: [], categories: [{ id: b, name: "Luz" }] };
  assert.deepEqual(filterTokens({ ...defaultFilters, period: "year" }, names), []);
  const tokens = filterTokens(
    { ...defaultFilters, q: "luz", kind: "expense", accounts: [a, b], category: b, state: "pending", min: "1.00" },
    names,
  );
  assert.deepEqual(
    tokens.map((token) => token.label),
    ["“luz”", "Gastos", "Principal", "Desconocido", "Luz", "Pendientes", "Desde 1,00 €"],
  );
  assert.deepEqual(tokens[2]?.clear, { accounts: [b] });
  assert.deepEqual(tokens[6]?.clear, { min: "" });
});
