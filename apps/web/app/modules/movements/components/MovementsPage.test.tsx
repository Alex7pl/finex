import assert from "node:assert/strict";
import test from "node:test";
import {
  accountId,
  dashboardFixture,
  destinationId,
} from "@finex/shared/dashboard/dashboard.fixtures.test-support.js";
import { defaultFilters } from "@finex/shared/movements/movements.filters.js";
import { movementRoute } from "@finex/shared/movements/movements.format.js";
import type { TransactionListItem } from "@finex/shared/transactions/transactions.schema.js";
import { renderToStaticMarkup } from "react-dom/server";
import { createMemoryRouter, RouterProvider } from "react-router";
import type { MovementsData } from "../movements.types.js";
import { MovementsPage } from "./MovementsPage.js";

const transfer = dashboardFixture.transactions.items[0]!;
const main = { id: accountId, name: "Mi cuenta real", color: null };
const savings = { id: destinationId, name: "Ahorros", color: "#b38a4e" };
const expense: TransactionListItem = {
  ...transfer,
  id: "00000000-0000-4000-8000-000000000090",
  type: "expense",
  kind: "expense",
  description: "Cena con amigos",
  amount: "68.50",
  created_at: "2026-10-18T19:40:00Z",
  state: "Mixed",
  is_internal_transfer: false,
  from_account: null,
  balance_after: "1166.06",
  splits: [
    { id: "00000000-0000-4000-8000-000000000091", account: main, amount: "40.00", state: "Completed",
      budget: { id: "00000000-0000-4000-8000-000000000093", name: "Ocio", direction: "spending" } },
    { id: "00000000-0000-4000-8000-000000000092", account: savings, amount: "28.50", state: "Pending", budget: null },
  ],
};
const data: MovementsData = {
  user: dashboardFixture.user,
  accounts: [
    dashboardFixture.accounts[0]!,
    { ...dashboardFixture.accounts[0]!, ...savings, balance: "500.00" },
  ],
  categories: [
    { id: "00000000-0000-4000-8000-000000000094", name: "Restaurantes", kind: "expense", emoji: null,
      color: null, created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" },
  ],
  budgets: [...dashboardFixture.budgets, ...dashboardFixture.goals],
  list: {
    items: [transfer, expense],
    summary: { income: "2000.00", expense: "68.50", net: "1931.50", moved: "60.00",
      counts: { income: 1, expense: 1, transfer: 1 } },
    total: 2, page: 1, limit: 30, has_more: false,
  },
  detail: null,
  debt: null,
  filters: defaultFilters,
};

function render(value: MovementsData) {
  const router = createMemoryRouter(
    [{ path: "/movements", element: <MovementsPage data={value} /> }],
    { initialEntries: ["/movements"] },
  );
  try {
    return renderToStaticMarkup(<RouterProvider router={router} />);
  } finally {
    router.dispose();
  }
}

test("the list shows totals, day groups, one balance per row and which balance it is", () => {
  const html = render(data);
  for (const expected of [
    "2000,00 €", "68,50 €", "+1931,50 €", "60,00 €",
    "2 movimientos", "Saldo total de tus cuentas, después de cada movimiento",
    "Transferencia real", "Cena con amigos", "−68,50 €", "1166,06 €", "1234,56 €",
    "En parte", "Ocio", "Nuevo movimiento", "Más filtros",
  ])
    assert.ok(html.includes(expected), expected);
  // Two movements on different days are two groups.
  assert.equal(html.match(/<h3 class="border-b/g)?.length, 2);
  assert.match(html, /<a(?=[^>]*href="\/movements")(?=[^>]*aria-current="page")/);
  assert.ok(html.includes(`movement=${expense.id}`));
  assert.ok(!html.includes("Nada con estos filtros"));
  assert.ok(!html.includes("Filtrando por"));
});

test("an account filter renames the balance and shows what is being filtered; no results offers to clear", () => {
  const filtered = render({
    ...data,
    filters: { ...defaultFilters, accounts: [destinationId], kind: "expense", q: "cena" },
    list: { ...data.list, items: [], total: 0 },
  });
  for (const expected of [
    "Saldo de Ahorros", "Filtrando por", "Quitar filtro Ahorros", "Quitar filtro Gastos",
    "Nada con estos filtros", "Quitar todos los filtros", "0 movimientos",
  ])
    assert.ok(filtered.includes(expected), expected);
  // The form keeps the filters chosen with links.
  assert.match(filtered, /<input type="hidden" name="account" value="00000000-0000-4000-8000-000000000011"\/>/);
  assert.match(filtered, /<input type="hidden" name="kind" value="expense"\/>/);
});

test("the detail explains the lines, lets a pending expense line be paid and filters by its account", () => {
  const html = render({
    ...data,
    filters: { ...defaultFilters, movement: expense.id },
    detail: {
      ...expense,
      effects: [
        { account: main, before: "1206.06", after: "1166.06", pending: "0.00" },
        { account: savings, before: "500.00", after: "500.00", pending: "28.50" },
      ],
    },
  });
  for (const expected of [
    "Gasto · Parcialmente completado", "De dónde sale y a dónde va", "Cómo se reparte", "2 líneas",
    "Cuenta para Ocio", "Sin presupuesto ni objetivo", "Marcar como pagado",
    "Tu saldo, antes y después", "−40,00 €", "Sin cambios", "Quedan 28,50 € pendientes en esta cuenta",
    "Cambiar categoría", "Ver solo Ahorros", "Cerrar detalle", "Editar movimiento", "Eliminar movimiento",
  ])
    assert.ok(html.includes(expected), expected);
  assert.equal(html.match(/Marcar como pagado/g)?.length, 1);
  assert.match(html, /aria-current="true"[^>]*>(?:(?!<\/a>).)*Cena con amigos/s);
});

test("a row reads from the source to the accounts, and an expense from the accounts to its budget", () => {
  assert.deepEqual(movementRoute(expense), {
    from: [main, savings], to: [{ name: "Ocio" }], note: null,
  });
  assert.deepEqual(
    movementRoute({ ...expense, kind: "income", type: "income",
      source: { kind: "income", id: expense.id, name: "Nómina" },
      splits: [{ ...expense.splits[1]!, budget: { id: expense.id, name: "Viaje", direction: "saving" } }] }),
    { from: [{ name: "Nómina" }], to: [savings], note: "cuenta para Viaje" },
  );
  assert.deepEqual(movementRoute(transfer).from, [transfer.from_account]);
});
