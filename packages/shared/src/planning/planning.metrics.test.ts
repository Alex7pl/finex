import assert from "node:assert/strict";
import test from "node:test";
import {
  budget,
  dailyHistory,
  emergency,
  emergencyHistory,
  groceries,
  groceriesHistory,
  laptop,
  laptopHistory,
  leisure,
  monthlyHistory,
  today,
} from "./planning.fixtures.test-support.js";
import {
  isFlagged,
  matchesStatus,
  planningCard,
  planningDetail,
  planningSummary,
} from "./planning.metrics.js";

const stat = (detail: ReturnType<typeof planningDetail>, label: string) =>
  detail.stats.find((item) => item.label === label);

test("goal card fills with what was reached", () => {
  const card = planningCard(emergency, today);
  assert.deepEqual(
    [card.status, card.big, card.sub, card.line, card.fill, card.paceLevel, card.pending],
    ["En curso", "4210,00 €", "de 10.000,00 € · 42,1 %", "Faltan 5790,00 €", 42.1, null, null],
  );
  assert.equal(planningCard(laptop, today).status, "Completado");
  assert.equal(planningCard(laptop, today).line, "Objetivo completado");
});

test("budget card drains, marks today's pace and says when it is at risk", () => {
  const card = planningCard(groceries, today);
  assert.equal(card.status, "Bajo control");
  assert.equal(card.big, "105,28 €");
  assert.equal(card.line, "Gastado 314,72 € · 74,9 %");
  // A quarter of the limit is left; today is day 20 of 31.
  assert.ok(Math.abs(card.fill - 25.07) < 0.01);
  assert.ok(Math.abs(card.paceLevel! - (100 * 11) / 31) < 0.001);

  const near = planningCard(budget(9, "Restaurantes", "spending", 18000, 17260), today);
  assert.deepEqual([near.status, near.alert, near.exceeded], ["Cerca del límite", true, false]);

  const over = planningCard(leisure, today);
  assert.deepEqual(
    [over.status, over.big, over.sub, over.fill, over.paceLevel, over.exceeded],
    ["Excedido", "−21,39 €", "por encima de 120,00 €", 0, null, true],
  );
});

test("pending amounts are told apart and never move the orb", () => {
  const withPending = planningCard({ ...groceries, pending: "25.00" }, today);
  assert.equal(withPending.pending, "25,00 € pendientes");
  assert.equal(withPending.fill, planningCard(groceries, today).fill);
});

test("summary totals every item and filters split them in two", () => {
  const goals = planningSummary([emergency, laptop]);
  assert.equal(goals.total, "5710,00 €");
  assert.deepEqual(goals.stats.map((item) => item.value), ["11.500 €", "49,7 %", "1 de 2"]);
  const caps = planningSummary([groceries, leisure]);
  assert.equal(caps.total, "105,28 €");
  assert.deepEqual(caps.stats.map((item) => item.value), ["540 €", "456,11 €", "1 de 2"]);
  assert.deepEqual(planningSummary([]), { segments: [], total: "0,00 €", stats: [] });

  assert.deepEqual([emergency, laptop, groceries, leisure].map(isFlagged), [false, true, false, true]);
  assert.deepEqual([emergency, laptop].filter(matchesStatus("b")), [laptop]);
  assert.deepEqual([emergency, laptop].filter(matchesStatus("a")), [emergency]);
  assert.equal([emergency, laptop].filter(matchesStatus("all")).length, 2);
});

test("goal evolution: pace, best month, estimated arrival, milestones and contributions", () => {
  const detail = planningDetail(emergency, emergencyHistory, today);
  assert.deepEqual(stat(detail, "Ritmo medio"), { label: "Ritmo medio", value: "421 €/mes", note: "en 10 meses" });
  assert.deepEqual(stat(detail, "Mejor mes"), { label: "Mejor mes", value: "620 €", note: "sept 2026" });
  assert.deepEqual(stat(detail, "Llegada estimada"), {
    label: "Llegada estimada",
    value: "feb 2028",
    note: "a este ritmo, en 14 meses",
  });
  assert.deepEqual(detail.milestones, [
    { label: "25 %", when: "sept 2026" },
    { label: "50 %", when: null },
    { label: "75 %", when: null },
    { label: "100 %", when: null },
  ]);
  assert.equal(detail.points.length, 10);
  assert.deepEqual(detail.points.at(-1), {
    x: 10,
    total: 421000,
    label: "dic 2026",
    text: "+400,00 € · total 4210,00 €",
  });
  assert.equal(detail.nowX, 10);
  assert.equal(detail.since, "mar 2026");
  assert.ok(detail.forecast && detail.forecast.x > 10 && detail.forecast.total > 421000);
  assert.equal(detail.ideal, false);
  assert.equal(detail.bars.length, 8);
  assert.deepEqual(detail.bars.at(-1), { label: "dic", amount: 40000, current: true });
  assert.equal(detail.barsAgainstLimit, false);
});

test("completed goal: no forecast, every milestone dated, completion month", () => {
  const detail = planningDetail(laptop, laptopHistory, today);
  assert.equal(detail.forecast, null);
  assert.deepEqual(detail.milestones!.map((item) => item.when), ["sept 2026", "oct 2026", "nov 2026", "dic 2026"]);
  assert.deepEqual(stat(detail, "Completado en"), {
    label: "Completado en",
    value: "dic 2026",
    note: "tras 5 meses ahorrando",
  });
  assert.equal(stat(detail, "Llegada estimada"), undefined);
});

test("a month without contributions still counts towards the pace", () => {
  const goal = budget(5, "Coche", "saving", 800000, 60000);
  const history = {
    ...monthlyHistory(goal, "2026-10", []),
    points: [{ date: "2026-10", amount: "300.00" }, { date: "2026-12", amount: "300.00" }],
  };
  const detail = planningDetail(goal, history, today);
  assert.equal(stat(detail, "Ritmo medio")!.value, "200 €/mes");
  assert.deepEqual(detail.points.map((point) => point.x), [1, 3]);
  assert.deepEqual(detail.bars.map((bar) => bar.amount), [30000, 0, 30000]);
});

test("budget evolution: daily allowance, ideal pace, forecast and previous periods", () => {
  const detail = planningDetail(groceries, groceriesHistory, today);
  assert.deepEqual(stat(detail, "Disponible por día"), {
    label: "Disponible por día",
    value: "9,57 €",
    note: "durante 11 días",
  });
  assert.deepEqual(stat(detail, "Frente al ritmo ideal"), {
    label: "Frente al ritmo ideal",
    value: "+43,75 €",
    note: "por encima de lo previsto para hoy",
    alert: true,
  });
  assert.deepEqual(stat(detail, "Previsión de cierre"), {
    label: "Previsión de cierre",
    value: "487,82 €",
    note: "superaría el límite en 67,82 €",
    alert: true,
  });
  assert.deepEqual([detail.domain, detail.nowX, detail.ideal, detail.stepped], [31, 20, true, true]);
  assert.deepEqual(detail.forecast, { x: 31, total: 48782 });
  assert.deepEqual(detail.points.at(-1), {
    x: 19,
    total: 31472,
    label: "19 dic",
    text: "−12,40 € · van 314,72 €",
  });
  assert.equal(detail.bars.length, 7);
  assert.deepEqual(detail.bars.map((bar) => bar.label), ["jun", "jul", "ago", "sept", "oct", "nov", "dic"]);
  assert.equal(detail.barsAgainstLimit, true);
  assert.equal(detail.barsNote, "Te pasaste del límite en 1 de los últimos 6 periodos.");
  assert.equal(detail.milestones, null);
});

test("budget under its pace, on the last day and without history", () => {
  const calm = budget(6, "Transporte", "spending", 9000, 4000);
  const detail = planningDetail(calm, dailyHistory(calm, [[1, 4000]]), today);
  assert.equal(stat(detail, "Frente al ritmo ideal")!.note, "por debajo de lo previsto para hoy");
  assert.equal(stat(detail, "Previsión de cierre")!.note, "dentro del límite");
  assert.equal(detail.barsNote, "Aquí verás cómo cierras cada periodo.");

  const last = planningDetail(calm, dailyHistory(calm, [[1, 4000]]), "2026-12-31");
  assert.deepEqual(stat(last, "Disponible por día"), {
    label: "Disponible por día",
    value: "50,00 €",
    note: "hoy es el último día",
  });
  assert.deepEqual(last.forecast, { x: 31, total: 4000 });

  const empty = planningDetail(budget(7, "Viajes", "spending", 25000, 0), dailyHistory(calm, []), today);
  assert.equal(empty.points.length, 0);
  assert.equal(stat(empty, "Previsión de cierre")!.value, "0,00 €");
});

test("quarterly periods count their own days and name previous quarters", () => {
  const clothes = budget(8, "Ropa", "spending", 30000, 9640, {
    period: "quarterly",
    period_start: "2026-10-01",
    period_end: "2026-12-31",
  });
  const history = {
    ...dailyHistory(clothes, []),
    points: [{ date: "2026-10-12", amount: "39.90" }, { date: "2026-11-16", amount: "56.50" }],
    previous: [{ start: "2026-07-01", end: "2026-09-30", amount: "312.00" }],
  };
  const detail = planningDetail(clothes, history, today);
  assert.deepEqual([detail.domain, detail.nowX], [92, 81]);
  assert.deepEqual(detail.points.map((point) => point.x), [12, 47]);
  assert.deepEqual(detail.bars.map((bar) => bar.label), ["T3", "T4"]);
  assert.equal(detail.barsNote, "Te pasaste del límite en el periodo anterior.");
  // Counted from the 25th they are not the quarters of the calendar.
  const shifted = planningDetail(
    { ...clothes, period_start: "2026-11-25", period_end: "2027-02-24" },
    { ...history, period_start: "2026-11-25", points: [], previous: [{ start: "2026-08-25", end: "2026-11-24", amount: "0.00" }] },
    today,
  );
  assert.deepEqual(shifted.bars.map((bar) => bar.label), ["ago", "nov"]);
});

test("outside the usual shape: figures that do not apply are left out", () => {
  // A cap that never resets: accumulated spending, no pace, allowance or forecast.
  const cap = budget(10, "Reforma", "spending", 500000, 120000, {
    period: null,
    period_start: null,
    period_end: null,
  });
  const forever = planningDetail(cap, monthlyHistory(cap, "2026-11", [70000, 50000]), today);
  assert.equal(planningCard(cap, today).paceLevel, null);
  assert.deepEqual(forever.stats.map((item) => item.label), ["Gasto medio", "Mes de más gasto"]);
  assert.deepEqual([forever.forecast, forever.ideal, forever.milestones], [null, false, null]);
  assert.equal(forever.points.at(-1)!.text, "−500,00 € · van 1200,00 €");

  // A goal with a period: the curve of the period, no milestones or arrival.
  const goal = budget(11, "Ahorro del mes", "saving", 50000, 20000, {
    period: "monthly",
    period_start: "2026-12-01",
    period_end: "2026-12-31",
  });
  const periodic = planningDetail(goal, dailyHistory(goal, [[6, 20000]]), today);
  assert.deepEqual([periodic.stats.length, periodic.forecast, periodic.ideal, periodic.milestones], [0, null, false, null]);
  assert.equal(periodic.points[0]!.text, "+200,00 € · total 200,00 €");
});

test("a goal without movements has nothing to chart and invites a first contribution", () => {
  const goal = budget(12, "Nuevo", "saving", 500000, 0);
  const detail = planningDetail(goal, monthlyHistory(goal, "2026-12", []), today);
  assert.equal(detail.points.length, 0);
  assert.equal(detail.forecast, null);
  assert.deepEqual(detail.stats.map((item) => item.value), ["—", "—", "—"]);
  assert.equal(stat(detail, "Llegada estimada")!.note, "haz tu primera aportación");
  assert.ok(detail.milestones!.every((item) => item.when === null));
});
