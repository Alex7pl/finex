import assert from "node:assert/strict";
import test from "node:test";
import {
  accountId,
  dashboardFixture,
} from "@finex/shared/dashboard/dashboard.fixtures.test-support.js";
import type { DashboardData } from "@finex/shared/dashboard/dashboard.types.js";
import { renderToStaticMarkup } from "react-dom/server";
import { createMemoryRouter, RouterProvider } from "react-router";
import { DashboardPage } from "./DashboardPage.js";
import { PeriodDialog } from "./PeriodDialog.js";

function render(dashboard: DashboardData) {
  const router = createMemoryRouter(
    [{ path: "/dashboard", element: <DashboardPage dashboard={dashboard} /> }],
    { initialEntries: ["/dashboard"] },
  );
  try {
    return renderToStaticMarkup(<RouterProvider router={router} />);
  } finally {
    router.dispose();
  }
}
test("DashboardPage renders API data, transfer routing and real profile without example figures or insights", () => {
  const html = render(dashboardFixture);
  for (const expected of [
    "Usuario de prueba",
    "150,25 €",
    "Comida real",
    "Mi cuenta real",
    "Mi viaje real",
    "Destino real",
    "Transferencia real",
    "octubre de 2026",
    "Abrir perfil de Usuario de prueba",
    "60,00 €",
    'data-widget-id="balance"',
    // Cada widget dice su cifra con las palabras de su página y lleva a ella.
    "Patrimonio neto",
    "30,25 € más que en septiembre",
    "Faltan 150,00 €",
    "El 100 % está en Mi cuenta real",
    "Nómina real",
    "Libre de deudas en ago 2044",
    "El 75 % se va en Comida",
    "12 movimientos",
    "y 11 más",
    'href="/budgets?selected=00000000-0000-4000-8000-000000000030"',
    'href="/movements?period=month&amp;movement=00000000-0000-4000-8000-000000000020"',
    // El mes se elige en la cabecera; el siguiente al actual no existe.
    "Periodo del resumen",
    'href="/dashboard?month=2026-09&amp;range=month"',
    'aria-label="19 oct: 150,25 €"',
  ])
    assert.ok(html.includes(expected), expected);
  for (const removed of [
    "Ana López",
    "4.892",
    "Insight de FineX",
    "Mercadona",
    "•••• 4821",
    "7 meses al ritmo actual",
    "Filtrar por cuenta",
    "Buscar movimientos",
    "Mes siguiente",
    "Paginación de movimientos",
    "transactionId=",
    "recharts",
  ])
    assert.ok(!html.includes(removed), removed);
});
test("a past month can step forward, an account hides what is not its own and other months open the whole list", () => {
  const html = render({
    ...dashboardFixture,
    filters: { month: "2026-09", range: "month", accountId },
  });
  assert.ok(html.includes("Mes siguiente"));
  assert.ok(html.includes("En Mi cuenta real"));
  assert.ok(!html.includes("Patrimonio neto"));
  assert.ok(html.includes('href="/movements?period=all"'));
});
test("chosen dates replace the month and its arrows, and leave the chart without its own period", () => {
  const html = render({
    ...dashboardFixture,
    filters: { ...dashboardFixture.filters, period: "2026-10-05_2026-10-14", custom: { from: "2026-10-05", to: "2026-10-14" } },
  });
  for (const text of ["5 oct – 14 oct 2026", "Volver a ver por meses", 'href="/dashboard?month=2026-10&amp;range=month"'])
    assert.ok(html.includes(text), text);
  for (const text of ["Mes anterior", "Periodo del gráfico"]) assert.ok(!html.includes(text), text);
});
test("empty API results display empty states and zero amounts instead of sample data", () => {
  const html = render({
    ...dashboardFixture,
    accounts: [],
    budgets: [],
    goals: [],
    incomes: [],
    debts: [],
    transactions: {
      ...dashboardFixture.transactions,
      items: [],
      total: 0,
      has_more: false,
    },
    balance: {
      ...dashboardFixture.balance,
      total_balance: "0.00",
      initial_balance: "0.00",
      income: "0.00",
      expenses: "0.00",
      history: [],
    },
    monthly: {
      ...dashboardFixture.monthly,
      total_balance: "0.00",
      income: "0.00",
      expenses: "0.00",
      expenses_by_category: [],
    },
  });
  for (const text of [
    "Todavía no tienes cuentas",
    "No tienes presupuestos",
    "Aún no tienes objetivos",
    "No hay movimientos",
    "Sin ingresos ni gastos",
    "Aún no tienes ingresos fijos",
    "Aún no tienes deudas apuntadas",
    "Sin gastos completados en este periodo",
    "Aún no hay saldo que dibujar",
    "0,00 €",
  ])
    assert.ok(html.includes(text), text);
});

test("the period dialog offers shortcuts with their dates and a calendar without a future", () => {
  const today = "2026-10-19";
  const router = createMemoryRouter([
    { path: "/", element: <PeriodDialog filters={dashboardFixture.filters} today={today} onClose={() => {}} /> },
  ]);
  const html = renderToStaticMarkup(<RouterProvider router={router} />);
  router.dispose();
  for (const text of ["Últimos 7 días", "13 oct – 19 oct 2026", "period=last-month", "Ver 1 oct – 19 oct 2026"])
    assert.ok(html.includes(text), text);
  assert.match(html, /<button(?=[^>]*disabled="")(?=[^>]*20 de octubre de 2026)/);
  assert.doesNotMatch(html, /<button(?=[^>]*disabled="")(?=[^>]*19 de octubre de 2026)/);
});
