import assert from "node:assert/strict";
import test from "node:test";
import type { UpdatedAccount } from "../accounts/accounts.schema.js";
import type { BudgetDto } from "../budgets/budgets.schema.js";
import { goalLines, landPlan, type IncomePlanDto } from "../ledger/income-plan.js";
import type { SourceDto } from "../ledger/ledger.schema.js";
import {
  addPart, fitPlan, freshDraft, planArrival, planBadge, planDraft, planFields, plannerView, planNumber, planOptions,
  removePart, setPart, type PlanContext, type PlanDraft,
} from "./planner.metrics.js";
import { account, month, source } from "./sources.fixtures.test-support.js";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [savings, broker, daily] = [id(901), id(902), id(903)];
const [japan, fund, house, laptop, food, trips] = [id(801), id(802), id(803), id(804), id(805), id(806)];
const accounts = [[account, "Nómina"], [savings, "Ahorro"], [broker, "Inversión"], [daily, "Diario"]].map(
  ([id, name]) => ({ id, name, color: null, balance: "0.00" }) as unknown as UpdatedAccount,
);
const budget = (id: string, name: string, direction: BudgetDto["direction"], limit: string, current: string, period: BudgetDto["period"] = null) =>
  ({
    id, name, direction, limit, current, period, remaining: String(Number(limit) - Number(current)),
    progress_percent: (Number(current) / Number(limit)) * 100,
  }) as BudgetDto;
const budgets = [
  budget(japan, "Japón", "saving", "3000.00", "1860.00"), budget(fund, "Fondo", "saving", "6000.00", "4200.00"),
  budget(house, "Piso", "saving", "20000.00", "7400.00"), budget(laptop, "Portátil", "saving", "1400.00", "350.00"),
  budget(food, "Comida", "spending", "400.00", "0.00", "monthly"), budget(trips, "Viajes", "spending", "1200.00", "0.00", "yearly"),
];
const part = (budget_id: string, amount: string) => ({ budget_id, amount });
const base: IncomePlanDto = {
  stay: [part(laptop, "100.00")],
  transfers: [
    { account_id: savings, amount: "400.00", goals: [part(japan, "200.00"), part(fund, "100.00")] },
    { account_id: broker, amount: "300.00", goals: [part(house, "300.00")] },
    { account_id: daily, amount: "500.00", goals: [] },
  ],
  budgets: [part(food, "400.00")],
  month: { amount: null, income: null, transfers: [] },
};
const income = (plan: Partial<IncomePlanDto> = {}, extra: Partial<SourceDto> = {}) =>
  source(1, "income", "Nómina", "2000.00", { plan: { ...base, ...plan }, ...extra });
const context = (item: SourceDto): PlanContext => ({ item, accounts, budgets, month });
const view = (item: SourceDto, draft: PlanDraft = planDraft(item)) => plannerView(context(item), draft);

test("the two limits: what moves and what is assigned, both against what arrives", () => {
  const shown = view(income());
  assert.deepEqual([shown.move.text, shown.move.share, shown.move.legend[0]!.text], ["1200 € de 2000 €", "60 %", "Se quedan 800 € en Nómina"]);
  assert.deepEqual([shown.assign.text, shown.assign.share], ["1100 € de 2000 €", "55 %"]);
  assert.deepEqual([shown.stay.amount, shown.stay.free, shown.stay.status], ["800 €", "700 € sin objetivo", null]);
  assert.equal(shown.transfers[1]!.row.note, "Toda para objetivos");
  assert.equal(shown.stay.goals[0]!.note, "25 % → 32 % · oct 2027");
  assert.equal(shown.budgets[0]!.note, "Cubre todo el límite de 400 €");
  assert.deepEqual([shown.footer.title, shown.footer.action, shown.footer.undo],
    ["El cobro de 2000 € y 3 transferencias por 1200 €", "Crear 4 movimientos pendientes", false]);
  assert.deepEqual([planBadge(income())!.text, planBadge(source(2, "income", "Clases", "240.00"))!.text], ["Asignado 55 %", "Sin reparto todavía"]);
  assert.equal(planBadge(income({}, { is_active: false })), null);
});

test("a part stops at whichever limit comes first and says which", () => {
  const item = income();
  const draft = planDraft(item);
  const at = (key: string, value: number) => {
    const { draft: next, stop } = setPart(draft, item, key, value);
    const shown = view(item, next);
    const row = [...shown.transfers.map((one) => one.row), ...shown.budgets, ...shown.stay.goals, ...shown.transfers.flatMap((one) => one.goals)].find((one) => one.key === key)!;
    assert.equal(shown.over, false);
    return [row.value, stop?.text ?? null];
  };
  assert.deepEqual(at(`t:${daily}`, 60000), [60000, null]);
  assert.deepEqual(at(`t:${daily}`, 500000), [120000, "Tope: lo que se queda ya está en objetivos"]);
  assert.deepEqual(at(`t:${savings}`, 0), [30000, "Dentro hay 300 € en objetivos"]);
  assert.deepEqual(at(`g:${savings}:${japan}`, 90000), [30000, "Tope: la transferencia está llena"]);
  assert.deepEqual(at(`g:${account}:${laptop}`, 200000), [80000, "Tope: no se queda más dinero aquí"]);
  assert.deepEqual(at(`b:${food}`, 200000), [130000, "Tope: ya lo has asignado todo"]);
  assert.equal(removePart(draft, item, `t:${savings}`).transfers.length, 2);
  assert.equal(removePart(draft, item, `g:${savings}:${japan}`).transfers[0]!.goals.length, 1);
});

test("less money than planned: everything goes down together, except what has already moved", () => {
  const plan = { ...base, budgets: [part(food, "1300.00")] };
  const item = income(plan, { month_accrued_amount: "0.00" });
  const short = { ...planDraft(item), amount: "1500.00" };
  const shown = view(item, short);
  assert.equal(shown.warning, "Asignas 500 € de más.");
  assert.equal(view(item, fitPlan(short, item)).over, false);
  const made = income({ ...plan, month: { amount: null, income: null, transfers: [{ account_id: savings, id: id(1), state: "Completed" }] } });
  for (const amount of ["1000.00", "600.00", "431.17"]) {
    const next = fitPlan({ ...short, amount }, made);
    assert.deepEqual(next.transfers[0], base.transfers[0]);
    assert.equal(view(made, next).over, false, amount);
  }
});

test("adding: only what is missing, with an amount that fits; a transfer grows to hold its goal", () => {
  const item = income({ transfers: [base.transfers[1]!], stay: [] });
  const draft = planDraft(item);
  const names = (target: string) => planOptions(context(item), draft, target).options.map(({ name, amount }) => [name, amount]);
  assert.deepEqual(names("t"), [["Ahorro", 20000], ["Diario", 20000]]);
  // Al año son 1200: al mes le tocan 100.
  assert.deepEqual(names("b"), [["Viajes", 10000]]);
  assert.deepEqual(names(`g:${broker}`), [["Japón", 20000], ["Fondo", 20000], ["Portátil", 20000]]);
  const grown = addPart(draft, item, `g:${broker}`, { id: japan, amount: 20000 });
  assert.equal(grown.transfers[0]!.amount, "500.00");
  assert.deepEqual(addPart(draft, item, `g:${account}`, { id: japan, amount: 5000 }).stay, [part(japan, "50.00")]);
});

test("once created: pending can change or be undone, done is locked, and what is registered rules", () => {
  const transfers = [{ account_id: savings, id: id(1), state: "Completed" as const }, { account_id: broker, id: id(2), state: "Pending" as const }];
  const item = income({ month: { amount: null, income: { id: id(3), state: "Pending", made: true }, transfers } },
    { month_accrued_amount: "2000.00", pending_amount: "2000.00" });
  const shown = view(item);
  assert.deepEqual([shown.footer.title, shown.footer.action, shown.footer.undo],
    ["1 transferencia por 500 €", "Crear 1 movimiento pendiente", true]);
  assert.deepEqual(shown.transfers.map((one) => one.row.locked), [true, false, false]);
  assert.deepEqual([shown.arrival.editable, shown.stay.status], [true, "Pendiente"]);
  // Lo hecho ya está dentro de lo reunido: 1860 incluye los 200.
  assert.equal(shown.transfers[0]!.goals[0]!.note.split(" ·")[0], "55 % → 62 %");
  const complete = view(income({ transfers: [base.transfers[0]!], month: { amount: null, income: { id: id(3), state: "Completed", made: true }, transfers: [transfers[0]!] } },
    { month_accrued_amount: "2000.00", month_settled_amount: "2000.00" }));
  assert.deepEqual([complete.footer.title, complete.footer.note, complete.footer.action, complete.footer.undo],
    ["2 de 2 movimientos hechos", "Diciembre está completo.", null, false]);

  // Registrado a mano por otro importe: no se repite ni se cambia desde aquí.
  const byHand = income({ transfers: [] }, { month_accrued_amount: "1800.00", month_settled_amount: "1800.00" });
  assert.deepEqual([planArrival(byHand).editable, planDraft(byHand).amount], [false, "1800.00"]);
  assert.equal(freshDraft({ ...planDraft(byHand), amount: "2000.00" }, byHand).amount, "1800.00");
  assert.equal(view(byHand).footer.action, "Aplicar los objetivos al cobro");
});

test("fields: Spanish numbers, and the usual amount is not stored", () => {
  assert.deepEqual(["1.200,50", "35", "", "12,", "1.5", "2.000", "x", "-1"].map(planNumber), [1200.5, 35, 0, 12, 1.5, 2000, null, null]);
  const item = income();
  assert.equal(JSON.parse(planFields(planDraft(item), item).plan).amount, null);
  assert.equal(JSON.parse(planFields({ ...planDraft(item), amount: "2100.00" }, item).plan).amount, "2100.00");
});

test("lines of a movement: each goal takes its part, the rest is left free, and what does not fit is refused", () => {
  const line = (amount: string) => ({ account_id: account, amount, state: "Completed" as const });
  assert.deepEqual(goalLines([line("60.00"), line("40.00")], [part(japan, "70.00"), part(fund, "0.00")]), [
    { ...line("70.00"), budget_id: japan }, { ...line("30.00"), budget_id: null },
  ]);
  assert.equal(goalLines([line("60.00")], [part(japan, "70.00")]), null);
  const landed = landPlan(base, savings);
  assert.deepEqual([landed.transfers.length, landed.stay.length], [2, 3]);
  assert.equal(landPlan(base, id(1)), base);
});
