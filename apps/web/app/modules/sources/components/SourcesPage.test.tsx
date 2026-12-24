import assert from "node:assert/strict";
import test from "node:test";
import { dashboardFixture } from "@finex/shared/dashboard/dashboard.fixtures.test-support.js";
import {
  car, debts, dividends, empty, family, incomes, month, mortgage, mortgageHistory, rental,
  rentalHistory, salary, salaryHistory, sofa, today,
} from "@finex/shared/sources/sources.fixtures.test-support.js";
import { renderToStaticMarkup } from "react-dom/server";
import { createMemoryRouter, RouterProvider } from "react-router";
import type { SourcesData } from "../sources.types.js";
import { DeleteSourceDialog, PaymentDialog, SourceFormDialog } from "./SourcesDialogs.js";
import { SourcesPage } from "./SourcesPage.js";

function renderAt(path: string, element: React.ReactNode) {
  const router = createMemoryRouter([{ path, element }], { initialEntries: [path] });
  try {
    return renderToStaticMarkup(<RouterProvider router={router} />);
  } finally {
    router.dispose();
  }
}

const page = (overrides: Partial<SourcesData>): SourcesData => ({
  user: dashboardFixture.user,
  kind: "income",
  items: incomes,
  others: debts,
  status: "all",
  selected: salary.id,
  history: salaryHistory,
  movements: [],
  today,
  accounts: dashboardFixture.accounts,
  categories: [],
  budgets: [],
  ...overrides,
});
const render = (data: SourcesData) =>
  renderAt(data.kind === "income" ? "/incomes" : "/debts", <SourcesPage data={data} />);
const has = (html: string, expected: string[]) => {
  for (const text of expected) assert.ok(html.includes(text), text);
};
const lacks = (html: string, unexpected: string[]) => {
  for (const text of unexpected) assert.ok(!html.includes(text), text);
};
const pending = {
  ...dashboardFixture.transactions.items[0]!,
  splits: dashboardFixture.transactions.items[0]!.splits.map((line) => ({ ...line, state: "Pending" as const })),
};

test("Fixed incomes page: only incomes, summary, every status in words and the income detail", () => {
  const html = render(page({}));
  has(html, [
    "3 ingresos activos · diciembre 2026",
    "Entra cada mes",
    "2885,00 €",
    "Cobrado en diciembre",
    "Por cobrar este mes",
    "Tras tus cuotas",
    "Nómina", "Alquiler del garaje", "Dividendos", "Clases particulares",
    "Cobrado", "Pendiente de cobro", "Por registrar", "En pausa",
    "Sin registrar en diciembre",
    "Registrar diciembre",
    "Cobrado cada mes",
    "jul 3980,00 €",
    "Media por mes",
    "153,33 € por encima de lo previsto",
    "Peso en tus ingresos",
    "Registrar cobro",
    "Pausar",
    "Editar Nómina",
    "Eliminar Nómina",
    "Nada registrado todavía.",
    "Añadir un ingreso",
    "Cada mes",
    'href="/movements?q=N%C3%B3mina&amp;period=all"',
  ]);
  lacks(html, ["Hipoteca", "Lo que queda por pagar", "De qué se compone"]);
  assert.match(html, /<a(?=[^>]*href="\/incomes")(?=[^>]*aria-current="page")/);
  assert.doesNotMatch(html, /<a(?=[^>]*href="\/debts")(?=[^>]*aria-current="page")/);
  assert.match(html, new RegExp(`<a(?=[^>]*selected=${salary.id})(?=[^>]*aria-current="true")`));
});

test("the income planner shows both limits, what stays, each transfer with its goals and what it will create", () => {
  const [main, other] = dashboardFixture.accounts;
  const goal = dashboardFixture.goals[0]!;
  const cap = dashboardFixture.budgets[0]!;
  const destination = { ...(other ?? main!), id: "00000000-0000-4000-8000-000000000950", name: "Inversión" };
  const plan = {
    stay: [], budgets: [{ budget_id: cap.id, amount: "100.00" }],
    transfers: [{ account_id: destination.id, amount: "400.00", goals: [{ budget_id: goal.id, amount: "200.00" }] }],
    month: { amount: null, income: null, transfers: [] as { account_id: string; id: string; state: "Pending" | "Completed" }[] },
  };
  const item = { ...dividends, amount: "1000.00", account_id: main!.id };
  const planned = (change: Partial<typeof plan>, extra = {}) =>
    render(page({
      items: [{ ...item, plan: { ...plan, ...change }, ...extra }], selected: item.id, history: empty(item),
      accounts: [main!, destination], budgets: [goal, cap],
    }));
  has(planned({}), [
    "Reparto de diciembre", "Llega este mes", "400 € de 1000 €", "Se quedan 600 €", "300 € de 1000 €", "Asignado 30 %",
    `Se queda en ${main!.name}`, "600 € sin objetivo", "Transferencia desde", 'aria-label="Parte de Inversión"',
    "200 € en objetivos", goal.name!, cap.name!, "El cobro de 1000 € y 1 transferencia por 400 €", "Crear 2 movimientos pendientes",
  ]);
  const over = planned({ budgets: [{ budget_id: cap.id, amount: "900.00" }] });
  has(over, ["Este mes no llega para todo.", "Asignas 100 € de más.", "Reducir todo en proporción"]);
  assert.match(over, /<button(?=[^>]*disabled)[^>]*>Crear 2 movimientos/);
  const waiting = planned({ month: { amount: null, income: null, transfers: [{ account_id: destination.id, id: salary.id, state: "Pending" }] } });
  has(waiting, ["Marcar hecho", "Eliminar los pendientes", "Crear 1 movimiento pendiente"]);
  // Hecha: ni se mueve ni se quita.
  lacks(planned({ month: { amount: null, income: null, transfers: [{ account_id: destination.id, id: salary.id, state: "Completed" }] } }),
    ["Marcar hecho", 'aria-label="Parte de Inversión"', "Quitar Inversión", "Eliminar los pendientes"]);
  has(planned({}, { is_active: false }), ["Este ingreso está en pausa"]);
  lacks(render(page({ kind: "debt", items: debts, others: incomes, selected: mortgage.id, history: mortgageHistory })), ["Reparto de"]);
});

test("a pending income offers to settle it from the main action and from its row", () => {
  const html = render(page({ selected: rental.id, history: rentalHistory, movements: [pending] }));
  has(html, ["650,00 € sin cobrar", "dic 650,00 € pendiente", 'value="settle"', `value="${pending.id}"`, "Pendiente"]);
  assert.equal(html.split("Marcar cobrado").length - 1, 2);
  lacks(html, ["Registrar cobro<"]);
  // Paused: no payment actions, and it can be resumed.
  const paused = render(page({ selected: incomes[3]!.id, history: empty(incomes[3]!), movements: [pending] }));
  has(paused, ["Reanudar", "en pausa, ahora no cuenta"]);
  lacks(paused, ["Marcar cobrado", "Registrar cobro<"]);
});

test("Debts page: only debts, what is owed, each shape's detail and Deudas as current", () => {
  const html = render(page({ kind: "debt", items: debts, others: incomes, selected: mortgage.id, history: mortgageHistory }));
  has(html, [
    "4 deudas en curso · diciembre 2026",
    "Debes en total",
    "136.500,44 €",
    "Cuotas al mes",
    "Libre de deudas en",
    "ago 2044",
    "De tus ingresos fijos",
    "Al día", "Cuota por pagar", "Fuera de plazo", "Sin vencer", "Saldada",
    "123.197 €",
    "16,8 % amortizado",
    "Lo que queda por pagar",
    "Previsión",
    "Fecha límite · jun 2046",
    "la próxima: 297,73 € de intereses y 444,57 € de capital",
    "Cuotas restantes",
    "De qué se compone",
    "28,4 % de sobrecoste",
    "En cuotas mensuales",
    "2,9 % anual",
    "Pagar cuota",
  ]);
  lacks(html, ["Nómina", "Cobrado cada mes"]);
  assert.match(html, /<a(?=[^>]*href="\/debts")(?=[^>]*aria-current="page")/);
  // The curve reads as a sentence without a pointer.
  assert.match(html, /role="img" aria-label="Quedan 147\.114,07 €\. A esta cuota la terminas en ago 2044/);

  const due = render(page({ kind: "debt", items: debts, others: incomes, selected: family.id, history: empty(family) }));
  has(due, ["6367,25 €", "Vence en", "jul 2028", "335,12 €", "De una vez, al vencimiento", "2 % anual compuesto", ">Pagar<"]);
  const late = render(page({ kind: "debt", items: debts, others: incomes, selected: car.id, history: empty(car) }));
  has(late, ["5 meses después de la fecha límite", "289,00 € pendientes"]);
});

test("filter and empty page keep the summary and invite to create", () => {
  const settled = render(page({ kind: "debt", items: debts, others: incomes, status: "b", selected: sofa.id, history: empty(sofa) }));
  has(settled, ["136.500,44 €", "Sofá a plazos", "Ya no debes nada", "todas pagadas"]);
  // Only the settled one has a card, and it offers neither payment nor pause.
  assert.equal(settled.split('aria-label="Hipoteca:').length - 1, 0);
  lacks(settled, ["Pagar cuota", "Pausar"]);
  const hidden = render(page({ status: "b", items: [salary, dividends], selected: null, history: null }));
  has(hidden, ["No hay ingresos que mostrar con este filtro."]);
  const none = render(page({ items: [], others: [], selected: null, history: null }));
  has(none, ["0 ingresos activos", "0,00 €", "Aún no tienes ingresos fijos", "Nuevo ingreso fijo", "Añadir un ingreso"]);
  lacks(none, ["Registrar diciembre"]);
});

test("dialogs: the debt form asks how it is paid, the payment is prefilled, the delete names it", () => {
  const close = () => {};
  const accounts = dashboardFixture.accounts;
  const create = renderAt("/debts", <SourceFormDialog kind="debt" accounts={accounts} categories={[]} month={month} onClose={close} onSaved={close} />);
  has(create, ["Nueva deuda", "Cómo se paga", "En cuotas", "De una vez, al vencimiento", "Sin fin, cada mes",
    "Capital que debes", "Con un tipo (%)", "Importe conocido", "Sin intereses", "Tipo de interés anual (%)",
    "Fecha límite (opcional)", "Se paga desde", "Crear deuda", 'value="save-source"']);
  const income = renderAt("/incomes", <SourceFormDialog kind="income" accounts={accounts} categories={[]} month={month} onClose={close} onSaved={close} />);
  has(income, ["Nuevo ingreso fijo", "Importe de cada mes", "Llega a"]);
  lacks(income, ["Cómo se paga", "Capital que debes"]);
  const edit = renderAt("/debts", <SourceFormDialog kind="debt" item={family} accounts={accounts} categories={[]} month={month} onClose={close} onSaved={close} />);
  has(edit, ["Cambiar Préstamo familiar", "Vencimiento", 'value="6000,00"', 'value="2028-07-15"', "Guardar cambios", `value="${family.id}"`]);
  lacks(edit, ["Cuota de cada mes"]);

  const pay = renderAt("/debts", <PaymentDialog item={mortgage} accounts={accounts} month={month} onClose={close} />);
  has(pay, ["Pagar cuota de Hipoteca", 'value="742,30"', "De esta cuota, 297,73 € son intereses", "Pagada", "Pendiente", "Sale de"]);
  const remove = renderAt("/debts", <DeleteSourceDialog item={mortgage} canPause onClose={close} />);
  has(remove, ["«Hipoteca» dejará de aparecer", "Sus 60 movimientos se conservan en Movimientos", "Pausar en su lugar", "Eliminar"]);
  lacks(renderAt("/debts", <DeleteSourceDialog item={sofa} canPause={false} onClose={close} />), ["Pausar en su lugar"]);
});
