import assert from "node:assert/strict";
import test from "node:test";
import {
  car, classes, debts, dividends, empty, family, incomes, month, mortgage, mortgageHistory,
  phone, rent, rental, rentalHistory, salary, salaryHistory, sofa, source,
} from "./sources.fixtures.test-support.js";
import { parseAccrueForm, parseRate, parseSourceForm, sourceFields } from "./sources.form.js";
import {
  accrueHint, matchesStatus, monthlySum, planPreview, sourceCard, sourceDetail, sourceFacts,
  sourcesSummary, span, usualPayment,
} from "./sources.metrics.js";

const stat = (stats: { label: string; value: string; note: string }[], label: string) => {
  const found = stats.find((item) => item.label === label);
  assert.ok(found, label);
  return [found.value, found.note];
};

test("summary: monthly sums leave out paused items and settled debts, and cross both pages", () => {
  const quotas = [source(20, "debt", "A", "1000.00"), source(21, "debt", "B", "936.30"), sofa, family];
  const list = [salary, rental, classes];
  const summary = sourcesSummary("income", list, quotas, month);
  assert.equal(summary.total, "2790,00 €");
  assert.equal(summary.eyebrow, "2 ingresos activos · diciembre 2026");
  assert.deepEqual(summary.stats.map((item) => item.value), ["2140,00 €", "650,00 €", "853,70 €/mes"]);
  assert.deepEqual(summary.segments.map((item) => item.name), ["Nómina", "Alquiler del garaje"]);
  assert.equal(sourcesSummary("income", [], [], month).total, "0,00 €");

  const owing = [car, phone, rent, sofa];
  const owed = sourcesSummary("debt", owing, list, month);
  assert.equal(owed.total, "7061,00 €");
  // 289 + 125 + 850 of 2790: the settled one no longer takes anything.
  assert.deepEqual(owed.stats.map((item) => item.value), ["1264,00 €", "850,00 €", "nov 2028", "45,3 %"]);
  assert.equal(owed.todo, 0);
  assert.equal(sourcesSummary("income", incomes, [], month).todo, 1);
  assert.equal(monthlySum(debts, month), 85000 + 74230 + 28900);
});

test("cards: status in words, orb level and tone for every shape", () => {
  const card = (item: Parameters<typeof sourceCard>[0]) => {
    const { status, fill, tone, dashed, alert } = sourceCard(item, month);
    return [status, Math.round(fill), tone, dashed, alert];
  };
  assert.deepEqual(card(salary), ["Cobrado", 100, "gold", false, false]);
  assert.deepEqual(card(rental), ["Pendiente de cobro", 0, "gold", true, true]);
  assert.deepEqual(card(dividends), ["Por registrar", 0, "gold", false, false]);
  assert.deepEqual(card(classes), ["En pausa", 0, "gold", true, false]);
  assert.equal(sourceCard(dividends, month).line, "Sin registrar en diciembre");
  assert.deepEqual(card(rent), ["Al día", 100, "tide", false, false]);
  assert.deepEqual(card(source(30, "debt", "Luz", "60.00")), ["Cuota por pagar", 0, "tide", false, false]);
  // 123197.19 of 148000 still owed: about five sixths.
  const loan = sourceCard(mortgage, month);
  assert.deepEqual([loan.status, Math.round(loan.fill), loan.big], ["Cuota por pagar", 83, "123.197 €"]);
  assert.match(loan.sub, /de capital, de 148\.000 € · 16,8 % amortizado/);
  assert.equal(loan.line, "742,30 €/mes · 212 cuotas");
  // Its projected end (nov 2028) is later than its deadline (jun 2028).
  assert.deepEqual(card(car), ["Fuera de plazo", 100, "ember", true, true]);
  assert.deepEqual(card(family), ["Sin vencer", 100, "tide", false, false]);
  assert.equal(sourceCard(family, month).line, "Faltan 1 año y 7 meses");
  assert.deepEqual(card({ ...family, time_limit: "2026-10-15T10:00:00.000Z" }), ["Vencida", 100, "ember", false, true]);
  assert.deepEqual(card(sofa), ["Saldada", 0, "tide", false, false]);
  assert.deepEqual(card({ ...mortgage, is_active: false }), ["En pausa", 83, "tide", true, false]);
  assert.equal(span(1), "1 mes");
  assert.equal(span(24), "2 años");
});

test("filter and address: b is paused incomes or settled debts", () => {
  assert.deepEqual(incomes.filter(matchesStatus("b", month)).map((item) => item.name), ["Clases particulares"]);
  assert.deepEqual(debts.filter(matchesStatus("b", month)).map((item) => item.name), ["Sofá a plazos"]);
  assert.equal(debts.filter(matchesStatus("a", month)).length, 4);
  assert.equal(debts.filter(matchesStatus("all", month)).length, 5);
});

test("detail of an income: twelve months against the expected amount", () => {
  const detail = sourceDetail(salary, salaryHistory, month, 279000);
  assert.equal(detail.curve, null);
  assert.equal(detail.bars?.length, 12);
  const july = detail.bars![6]!;
  assert.deepEqual([july.label, july.amount, july.tone], ["jul", 398000, "above"]);
  assert.equal(detail.bars![11]!.tone, "current");
  assert.deepEqual(stat(detail.stats, "Cobrado en 12 meses"), ["27.520,00 €", "12 meses con movimientos"]);
  assert.deepEqual(stat(detail.stats, "Media por mes"), ["2293,33 €", "153,33 € por encima de lo previsto"]);
  assert.deepEqual(stat(detail.stats, "Peso en tus ingresos"), ["76,7 %", "de lo que entra fijo cada mes"]);
  // Registered but not collected: a pending bar, and nothing counts as moved.
  const waiting = sourceDetail(rental, rentalHistory, month, 279000);
  assert.deepEqual([waiting.bars![11]!.tone, waiting.bars![11]!.text], ["pending", "dic 650,00 € pendiente"]);
  assert.deepEqual(stat(waiting.stats, "Pendiente de cobro"), ["650,00 €", "registrado, pero aún no se ha movido el dinero"]);
  const none = sourceDetail(dividends, empty(dividends), month, 279000);
  assert.ok(none.bars!.every((bar) => bar.tone === "none"));
  assert.deepEqual(stat(none.stats, "Media por mes"), ["—", "sin movimientos este año"]);
});

test("detail of a debt: stats for each shape, the curve and the capital/interest split", () => {
  const loan = sourceDetail(mortgage, mortgageHistory, month, 279000);
  assert.equal(loan.bars, null);
  assert.deepEqual(stat(loan.stats, "Cuota"), ["742,30 €", "la próxima: 297,73 € de intereses y 444,57 € de capital"]);
  assert.deepEqual(stat(loan.stats, "Cuotas restantes"), ["212", "al 2,9 % anual"]);
  assert.deepEqual(stat(loan.stats, "Fin previsto"), ["ago 2044", "1 año y 10 meses antes de la fecha límite"]);
  assert.deepEqual(stat(loan.stats, "Intereses de toda la deuda"), ["42.000,00 €", "pagados 19.735,19 € · faltan 22.264,81 €"]);
  assert.equal(loan.mix?.interestText, "42.000 € · 28,4 % de sobrecoste · al 2,9 %");
  // Two payments lowered the capital by their principal part only.
  const curve = loan.curve!;
  assert.deepEqual(curve.solid.map((point) => point.y), [14800000, 14755757, 14711407, 14711407]);
  assert.equal(curve.projection.at(-1)!.y, 0);
  assert.equal(curve.totalLabel, "Capital 148.000 €");
  assert.equal(curve.limitLabel, "Fecha límite · jun 2046");

  const late = sourceDetail(car, empty(car), month, 279000);
  assert.deepEqual(stat(late.stats, "Fin previsto"), ["nov 2028", "5 meses después de la fecha límite"]);
  assert.deepEqual(stat(late.stats, "Pagado hasta hoy"), ["0,00 €", "0 % del total · 289,00 € pendientes"]);
  assert.deepEqual(stat(late.stats, "Cuota"), ["289,00 €", "10,4 % de tus ingresos fijos"]);
  assert.match(late.curve!.note, /terminarías 5 meses después de la fecha límite/);
  assert.equal(late.curve!.projection.length, 2);

  // Due in 19 months: 6367.25 / 19.
  const due = sourceDetail(family, empty(family), month, 279000);
  assert.deepEqual(stat(due.stats, "A pagar al vencimiento"), ["6367,25 €", "367,25 € son intereses"]);
  assert.deepEqual(stat(due.stats, "Vence en"), ["jul 2028", "dentro de 1 año y 7 meses"]);
  assert.deepEqual(stat(due.stats, "Para llegar, aparta"), ["335,12 €", "cada mes hasta el vencimiento"]);
  assert.match(due.curve!.note, /se paga entera en jul 2028 y hasta entonces crece al 2 % anual compuesto/);

  const paid = sourceDetail(sofa, empty(sofa), month, 279000);
  assert.deepEqual(stat(paid.stats, "Fin previsto"), ["Saldada", "ya no debes nada"]);
  assert.deepEqual([paid.curve!.projection.length, paid.curve!.tip], [0, "Saldada"]);
});

test("form: parses each shape and explains each refusal", () => {
  const form = (values: Record<string, string>) => {
    const data = new FormData();
    for (const [key, value] of Object.entries(values)) data.set(key, value);
    return data;
  };
  const account_id = salary.account_id;
  const income = parseSourceForm("income", form({ name: " Nómina ", amount: "2.140,00", account_id, category_id: "" }), month);
  assert.deepEqual(income.ok && income.body, { name: "Nómina", amount: "2140.00", account_id, category_id: null });
  const loan = { name: "Reforma", mode: "quotas", amount: "310", capital: "9000", interest_mode: "rate", rate: "6,5", time_limit: "2029-06-30", account_id };
  const parsed = parseSourceForm("debt", form(loan), month);
  assert.ok(parsed.ok);
  assert.deepEqual(parsed.body, {
    name: "Reforma", amount: "310.00", account_id, category_id: null, capital: "9000.00", interests: null,
    time_limit: "2029-06-30T12:00:00.000Z", payment_type: "installments", interest_rate: "6.5",
  });
  // 9000 at 6.5 % with 310 a month, in December 2026: 32 installments ending after the deadline.
  const preview = planPreview(parsed.draft!, month)!;
  assert.deepEqual([preview.total, preview.interest_total, preview.installments_left, preview.end_month, preview.late],
    [981852, 81852, 32, "2029-07", true]);
  assert.equal(preview.text, "Devolverás 9818,52 € (818,52 € de intereses) en 32 cuotas y terminarías en jul 2029, después de la fecha límite. Sube la cuota o aleja la fecha.");

  const maturity = parseSourceForm("debt", form({ name: "Familia", mode: "end", capital: "6000", interest_mode: "rate", rate: "2", time_limit: "2028-07-15", account_id }), month);
  assert.ok(maturity.ok);
  assert.deepEqual([maturity.body.amount, maturity.body.payment_type], [null, "maturity"]);
  assert.match(planPreview(maturity.draft!, month, family)!.text, /^Al vencimiento pagarás 6367,25 €, de los cuales 367,25 € son intereses\. Para llegar, aparta 335,12 € al mes\.$/);
  const known = parseSourceForm("debt", form({ ...loan, interest_mode: "amount", interests: "436" }), month);
  assert.ok(known.ok && known.body.interests === "436.00" && known.body.interest_rate === null);
  const open = parseSourceForm("debt", form({ name: "Alquiler", mode: "open", amount: "850", account_id }), month);
  assert.ok(open.ok && open.body.capital === null && open.draft === null);
  // Editing the rate keeps what was already repaid: only the plan for what is left changes.
  const edited = planPreview({ atMaturity: false, capital: 14800000, rate: 2, interests: 0, quota: 74230, limit: null }, month, mortgage)!;
  assert.equal(edited.remaining, 12319719);
  assert.ok(edited.installments_left < 212);

  const refuse = (values: Record<string, string>, expected: RegExp, kind: "debt" | "income" = "debt") => {
    const result = parseSourceForm(kind, form(values), month);
    assert.ok(!result.ok && expected.test(result.message), `${expected}`);
  };
  refuse({ ...loan, name: "" }, /nombre/);
  refuse({ ...loan, amount: "0" }, /mayor que cero/);
  refuse({ ...loan, account_id: "nope" }, /cuenta/);
  refuse({ ...loan, capital: "" }, /capital/);
  refuse({ ...loan, rate: "101" }, /tipo de interés/);
  refuse({ ...loan, capital: "10000", rate: "6", amount: "50" }, /no cubres ni los intereses del primer mes \(50,00 €\)/);
  refuse({ ...loan, mode: "end", time_limit: "" }, /fecha futura/);
  refuse({ ...loan, mode: "end", time_limit: "2026-12-31" }, /fecha futura/);
  refuse({ ...loan, interest_mode: "amount", interests: "abc" }, /intereses en total/);
  refuse({ name: "Nómina", amount: "", account_id }, /mayor que cero/, "income");
  assert.deepEqual([parseRate("6,5"), parseRate("100"), parseRate("0"), parseRate("6,555"), parseRate("100,01")], ["6.5", "100", null, null, null]);

  const payment = parseAccrueForm(form({ amount: "742,30", account_id, state: "Pending", description: " Diciembre " }));
  assert.deepEqual(payment.ok && payment.body, {
    amount: "742.30", description: "Diciembre", splits: [{ account_id, amount: "742.30", state: "Pending" }],
  });
  assert.equal(parseAccrueForm(form({ amount: "x", account_id })).ok, false);
});

test("payment: prefill, the limit and the early repayment preview", () => {
  assert.equal(usualPayment(salary), 214000);
  assert.equal(usualPayment(phone), 8000); // quota 125, only 80 left to register
  assert.equal(usualPayment(family), 636725);
  assert.equal(usualPayment(mortgage), 74230);
  assert.match(accrueHint(phone, 8000, month).text, /última cuota: el importe ya está ajustado a los 80,00 €/);
  const last = source(40, "debt", "Resto", "500.00", {
    capital: "300.00", interest_rate: "6.00", total_amount: "301.50", remaining_amount: "300.00",
    next_interest: "1.50", payoff_amount: "301.50", installments_left: 1, end_month: month,
  });
  assert.deepEqual(accrueHint(last, 40000, month), { alert: true, text: "Supera lo que queda de la deuda (301,50 €). Ajusta el importe." });
  assert.match(accrueHint(mortgage, 74230, month).text, /^De esta cuota, 297,73 € son intereses y 444,57 € bajan el capital/);
  // This month's quota is already paid: all of the extra payment lowers the capital.
  const extra = accrueHint({ ...mortgage, month_accrued_amount: "742.30" }, 200000, month);
  assert.match(extra.text, /^Con 2000,00 € de más ahorras [\d.]+,\d\d € en intereses y terminas \d+ meses antes\.$/);
  assert.match(accrueHint(family, 100000, month).text, /adelantar una parte/);
  assert.match(accrueHint(salary, 214000, month).text, /Se crea un movimiento/);
});

test("the form opens with what the source has, and reading it back changes nothing", () => {
  assert.deepEqual(
    [sourceFields().mode, sourceFields().interest_mode, sourceFields(rent).mode],
    ["quotas", "rate", "open"],
  );
  for (const item of [mortgage, car, family, rent]) {
    const fields = { ...sourceFields(item), account_id: item.account_id };
    const parsed = parseSourceForm("debt", new Map(Object.entries(fields)), month);
    assert.ok(parsed.ok, item.name);
    assert.equal(parsed.body.amount, item.amount);
    assert.equal(parsed.body.capital, item.capital);
    assert.equal(Number(parsed.body.interest_rate), Number(item.interest_rate));
  }
});

test("the facts of a source depend on how it is paid", () => {
  const facts = (item: typeof rent) =>
    Object.fromEntries(sourceFacts(item, sourceCard(item, month), "Principal", "Casa"));
  assert.equal(facts(salary).Importe, "2140,00 € al mes");
  assert.equal(facts(rent).Tipo, "Sin fin: se paga cada mes");
  assert.equal(facts(mortgage).Intereses, "2,9 % anual");
  assert.equal(facts(mortgage)["Fecha límite"], "30 de junio de 2046");
  assert.equal(facts(family)["Forma de pago"], "De una vez, al vencimiento");
  assert.equal(facts(classes).Estado, "En pausa");
});
