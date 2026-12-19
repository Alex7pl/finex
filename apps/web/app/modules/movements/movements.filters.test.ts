import assert from "node:assert/strict";
import test from "node:test";
import {
  apiQuery,
  balanceLabel,
  defaultFilters,
  movementsHref,
  parseFilters,
  periodStart,
} from "./movements.filters.js";

const a = "00000000-0000-4000-8000-000000000010";
const b = "00000000-0000-4000-8000-000000000011";
const now = new Date("2026-12-19T10:00:00Z");

test("filters survive a round trip through the address and ignore what they cannot read", () => {
  const filters = parseFilters(
    new URLSearchParams(
      `q=%20caf%C3%A9%20&period=year&sort=amount&kind=expense&account=${a}&account=${b}&account=${a}&account=nope` +
        `&budget=${a}&category=${b}&state=pending&min=10,5&max=1.250&page=3&movement=${a}`,
    ),
  );
  assert.deepEqual(filters, {
    q: "café", period: "year", sort: "amount", kind: "expense", accounts: [a, b], budget: a,
    category: b, state: "pending", min: "10.50", max: "1250.00", page: 3, movement: a,
  });
  assert.deepEqual(parseFilters(new URL(movementsHref(filters, { page: 3 }), "https://x").searchParams), filters);
  assert.deepEqual(
    parseFilters(new URLSearchParams("period=week&kind=all&state=x&budget=1&min=abc&page=0&sort=&q=")),
    defaultFilters,
  );
  assert.equal(movementsHref(defaultFilters), "/movements");
  // Changing a filter goes back to the first page.
  assert.equal(movementsHref(filters, { kind: null, movement: null }).includes("page="), false);
});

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
