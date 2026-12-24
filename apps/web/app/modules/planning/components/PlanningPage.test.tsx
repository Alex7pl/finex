import assert from "node:assert/strict";
import test from "node:test";
import { dashboardFixture } from "@finex/shared/dashboard/dashboard.fixtures.test-support.js";
import {
  budget,
  dailyHistory,
  emergency,
  emergencyHistory,
  groceries,
  groceriesHistory,
  laptop,
  leisure,
  monthlyHistory,
  today,
} from "@finex/shared/planning/planning.fixtures.test-support.js";
import { renderToStaticMarkup } from "react-dom/server";
import { createMemoryRouter, RouterProvider } from "react-router";
import { MovementDialog } from "../../movements/components/MovementDialog.js";
import type { PlanningData } from "../planning.types.js";
import { PlanningFormDialog } from "./PlanningDialogs.js";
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

test("Goals page: cards, summary, selected detail with its figures, and Objetivos as current", () => {
  const html = render(page({ movements: dashboardFixture.transactions.items.slice(0, 1) }));
  has(html, [
    "2 objetivos",
    "Ahorrado en total",
    "· desde mar 2026",
    "5710,00 €",
    "Fondo de emergencia",
    "Portátil nuevo",
    "4210,00 €",
    "de 10.000,00 € · 42,1 %",
    "Faltan 5790,00 €",
    "Objetivo completado",
    "Añadir un objetivo",
    "Evolución del ahorro",
    "421 €/mes",
    "feb 2028",
    "Hitos",
    "Aportaciones por mes",
    "Últimas aportaciones",
    "Aportar",
    "Eliminar Fondo de emergencia",
    `href="/movements?budget=${emergency.id}"`,
    // Every chart point says its date and amount without a pointer.
    'aria-label="dic 2026: +400,00 € · total 4210,00 €"',
  ]);
  assert.match(html, /<a(?=[^>]*href="\/goals")(?=[^>]*aria-current="page")/);
  // The selected card links to itself and is marked; the other one is not.
  assert.match(html, new RegExp(`<a(?=[^>]*selected=${emergency.id})(?=[^>]*aria-current="true")`));
  assert.doesNotMatch(html, new RegExp(`<a(?=[^>]*selected=${laptop.id})(?=[^>]*aria-current="true")`));
  assert.ok(!html.includes("Nada registrado todavía."));
  assert.ok(!html.includes("Ritmo ideal"));
});

test("Budgets page: draining cards, risk states in words, pace and previous periods", () => {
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
    "· Mensual · día 20 de 31",
    "Evolución del gasto",
    "Ritmo ideal",
    "9,57 €",
    "+43,75 €",
    "487,82 €",
    "superaría el límite en 67,82 €",
    "Te pasaste del límite en 1 de los últimos 6 periodos.",
    "Registrar gasto",
    "Nada registrado todavía.",
  ]);
  assert.match(html, /<a(?=[^>]*href="\/budgets")(?=[^>]*aria-current="page")/);
  assert.ok(!html.includes("Hitos"));
});

test("filters keep the summary of everything and show only what matches", () => {
  const html = render(page({ status: "b", selected: laptop.id, history: monthlyHistory(laptop, "2026-08", [150000]) }));
  has(html, ["5710,00 €", "Completado en", 'href="/goals?status=a&amp;selected='] );
  // Only the completed goal has a card; the other still counts in the summary.
  assert.ok(!html.includes(`selected=${emergency.id}`));
  assert.match(html, /<a(?=[^>]*href="\/goals\?status=b)(?=[^>]*aria-current="true")/);
});

test("empty states: first visit, nothing under a filter, and nothing recorded yet", () => {
  const first = render(page({ items: [], selected: null, history: null }));
  has(first, ["0 objetivos", "0,00 €", "Añadir un objetivo", "Aún no tienes objetivos."]);
  assert.ok(!first.includes('id="detalle"'));

  const none = render(page({ status: "b", items: [emergency], selected: null, history: null }));
  has(none, ["No hay objetivos que mostrar con este filtro."]);

  const fresh = budget(20, "Coche", "saving", 800000, 0);
  const blank = render(page({ items: [fresh], selected: fresh.id, history: monthlyHistory(fresh, "2026-12", []) }));
  has(blank, ["Aún no hay movimientos.", "Nada registrado todavía.", "haz tu primera aportación"]);
});

test("a cap that never resets shows its curve without pace, allowance or forecast", () => {
  const cap = budget(21, "Reforma", "spending", 500000, 120000, { period: null, period_start: null, period_end: null });
  const html = render(
    page({ direction: "spending", items: [cap], selected: cap.id, history: monthlyHistory(cap, "2026-11", [70000, 50000]) }),
  );
  has(html, ["Reforma", "Gasto medio", "Evolución del gasto"]);
  for (const absent of ["Ritmo ideal", "Disponible por día", "Previsión", "día 20 de"])
    assert.ok(!html.includes(absent), absent);
  // And a goal with a period keeps its chart but no milestones.
  const goal = budget(22, "Ahorro del mes", "saving", 50000, 20000, {
    period: "monthly",
    period_start: "2026-12-01",
    period_end: "2026-12-31",
  });
  const periodic = render(page({ items: [goal], selected: goal.id, history: dailyHistory(goal, [[6, 20000]]) }));
  has(periodic, ["Ahorro del mes", "Evolución del ahorro"]);
  assert.ok(!periodic.includes("Hitos"));
});

test("the new-movement dialog opens with the chosen goal or budget on its line", () => {
  const data = { accounts: dashboardFixture.accounts, categories: [], budgets: [emergency, groceries] };
  const selected = (id: string) => new RegExp(`<option(?=[^>]*value="${id}")(?=[^>]*selected)`);
  const goal = renderAt(
    "/goals",
    <MovementDialog data={data} onClose={() => {}} initial={{ type: "income", budget: emergency.id }} />,
  );
  assert.match(goal, selected(emergency.id));
  // An income may only count towards a goal, so the cap is not even offered.
  assert.ok(!goal.includes(groceries.id));
  const cap = renderAt(
    "/budgets",
    <MovementDialog data={data} onClose={() => {}} initial={{ type: "expense", budget: groceries.id }} />,
  );
  assert.match(cap, selected(groceries.id));
  const plain = renderAt("/movements", <MovementDialog data={data} onClose={() => {}} />);
  assert.doesNotMatch(plain, selected(emergency.id));
  assert.doesNotMatch(plain, selected(groceries.id));
});

test("only budgets that start again can be reset, one or all", () => {
  const caps = render(page({ direction: "spending", items: [groceries], selected: groceries.id, history: groceriesHistory }));
  has(caps, ["Reiniciar todos", 'aria-label="Reiniciar Supermercado"']);
  assert.ok(!render(page({})).includes("Reiniciar"));
  const form = renderAt(
    "/budgets",
    <PlanningFormDialog direction="spending" today={today} onClose={() => {}} onSaved={() => {}} />,
  );
  has(form, ['name="period_anchor"', 'value="2026-01-01"', "Se reinicia el día 1 de cada mes."]);
});
