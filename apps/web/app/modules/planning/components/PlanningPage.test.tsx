import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { createMemoryRouter, RouterProvider } from "react-router";
import { dashboardFixture } from "../../dashboard/dashboard.fixtures.test-support.js";
import {
  emergency,
  emergencyHistory,
  groceries,
  groceriesHistory,
  laptop,
  leisure,
  today,
} from "../planning.fixtures.test-support.js";
import type { PlanningData } from "../planning.types.js";
import { PlanningPage } from "./PlanningPage.js";

function renderAt(path: string, element: React.ReactNode) {
  const router = createMemoryRouter([{ path, element }], { initialEntries: [path] });
  try {
    return renderToStaticMarkup(<RouterProvider router={router} />);
  } finally {
    router.dispose();
  }
}

const page = (overrides: Partial<PlanningData>): PlanningData => ({
  user: dashboardFixture.user,
  direction: "saving",
  items: [emergency, laptop],
  status: "all",
  selected: emergency.id,
  history: emergencyHistory,
  movements: [],
  today,
  accounts: dashboardFixture.accounts,
  categories: [],
  budgets: [emergency, laptop, groceries, leisure],
  ...overrides,
});
const render = (data: PlanningData) =>
  renderAt(data.direction === "saving" ? "/goals" : "/budgets", <PlanningPage data={data} />);
const has = (html: string, expected: string[]) => {
  for (const text of expected) assert.ok(html.includes(text), text);
};

test("Goals page: cards, summary and Objetivos as current", () => {
  const html = render(page({}));
  has(html, [
    "2 objetivos",
    "Ahorrado en total",
    "5710,00 €",
    "Fondo de emergencia",
    "Portátil nuevo",
    "4210,00 €",
    "de 10.000,00 € · 42,1 %",
    "Faltan 5790,00 €",
    "Objetivo completado",
  ]);
  assert.match(html, /<a(?=[^>]*href="\/goals")(?=[^>]*aria-current="page")/);
  // The selected card links to itself and is marked; the other one is not.
  assert.match(html, new RegExp(`<a(?=[^>]*selected=${emergency.id})(?=[^>]*aria-current="true")`));
  assert.doesNotMatch(html, new RegExp(`<a(?=[^>]*selected=${laptop.id})(?=[^>]*aria-current="true")`));
});

test("Budgets page: draining cards and risk states in words", () => {
  const html = render(
    page({
      direction: "spending",
      items: [{ ...groceries, pending: "25.00" }, leisure],
      selected: groceries.id,
      history: groceriesHistory,
    }),
  );
  has(html, [
    "2 presupuestos",
    "Disponible ahora",
    "105,28 €",
    "quedan de 420,00 €",
    "Gastado 314,72 € · 74,9 %",
    "25,00 € pendientes",
    "Excedido",
    "−21,39 €",
    "por encima de 120,00 €",
    "Bajo control",
  ]);
  assert.match(html, /<a(?=[^>]*href="\/budgets")(?=[^>]*aria-current="page")/);
});

test("filters keep the summary of everything and show only what matches", () => {
  const html = render(page({ status: "b", selected: laptop.id }));
  has(html, ["5710,00 €", 'href="/goals?status=a&amp;selected=']);
  // Only the completed goal has a card; the other still counts in the summary.
  assert.ok(!html.includes(`selected=${emergency.id}`));
  assert.match(html, /<a(?=[^>]*href="\/goals\?status=b)(?=[^>]*aria-current="true")/);
});

test("empty states: first visit and nothing under a filter", () => {
  const first = render(page({ items: [], selected: null, history: null }));
  has(first, ["0 objetivos", "0,00 €", "Aún no tienes objetivos."]);
  const none = render(page({ status: "b", items: [emergency], selected: null, history: null }));
  has(none, ["No hay objetivos que mostrar con este filtro."]);
});
