import {
  debtFigures,
  monthIndex,
  projectInstallments,
  type DebtFigures,
} from "../ledger/debt-schedule.js";
import type {
  SourceDto,
  SourceHistory,
  SourceKind,
} from "../ledger/ledger.schema.js";
import { segmentColor } from "../charts.js";
import { madridMonth } from "../dates.js";
import { cents, formatMoney } from "../money.js";
import { eur, euros, monthLabel, percent, type ShelfStatus } from "../planning/planning.metrics.js";
import type { TransactionDto } from "../transactions/transactions.schema.js";
import { sourcesCopy } from "./sources.copy.js";

/* Todas las cifras derivadas de las dos páginas salen de aquí, en céntimos enteros.
   Lo que la API ya calcula (total, pendiente, cuotas, fin) se lee; aquí solo se
   deriva lo que es de la pantalla: estado, orbe, resumen, barras, curva y avisos. */

const c = (value: string | null) => (value === null ? 0 : Number(cents(value)));
const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;
const share = (part: number, whole: number) =>
  percent(Math.round((part / whole) * 1000) / 10);
const at = (index: number) =>
  new Date(Date.UTC(Math.floor(index / 12), index % 12, 15));
const format = (month: "long" | "short") =>
  new Intl.DateTimeFormat("es-ES", { month, timeZone: "UTC" });
const longMonth = format("long");
const shortMonth = format("short");

/** "diciembre" */
export const monthName = (month: string) => longMonth.format(at(monthIndex(month)));
/** Mes `YYYY-MM` de una fecha, en Europe/Madrid. */
export const monthOf = (iso: string) => madridMonth(new Date(iso));
/** "2 años y 3 meses" */
export function span(months: number) {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return [
    years ? plural(years, "año", "años") : "",
    rest || !years ? plural(rest, "mes", "meses") : "",
  ]
    .filter(Boolean)
    .join(" y ");
}
export const rateText = (rate: string | number) =>
  `${Number(rate).toLocaleString("es-ES", { maximumFractionDigits: 2 })} %`;
/** Céntimos como se escriben en un campo: "742,30". */
export const inputAmount = (value: number) =>
  (value / 100).toFixed(2).replace(".", ",");

export type SourceState = "paused" | "done" | "pend" | "wait" | "ok" | "todo";

export interface SourceCard {
  state: SourceState;
  /** El estado en palabras; nunca solo con color. */
  status: string;
  alert: boolean;
  done: boolean;
  late: boolean;
  /** Deuda con capital: tiene total, pendiente y fin. */
  fixed: boolean;
  atMaturity: boolean;
  byRate: boolean;
  /** Mes límite o de vencimiento, `YYYY-MM`. */
  limit: string | null;
  big: string;
  sub: string;
  line: string;
  fill: number;
  tone: "gold" | "tide" | "ember";
  dashed: boolean;
  orbNote: string;
}

export function sourceCard(item: SourceDto, month: string): SourceCard {
  const copy = sourcesCopy[item.kind];
  const fixed = item.total_amount !== null;
  const atMaturity = item.payment_type === "maturity";
  const byRate = fixed && !atMaturity && item.interest_rate !== null;
  const amount = c(item.amount);
  const owed = c(item.remaining_amount);
  const pending = c(item.pending_amount);
  const done = fixed && owed === 0 && pending === 0;
  const state: SourceState = !item.is_active
    ? "paused"
    : done
      ? "done"
      : pending > 0
        ? "pend"
        : atMaturity
          ? "wait"
          : c(item.month_accrued_amount) > 0
            ? "ok"
            : "todo";
  const limit = item.time_limit ? monthOf(item.time_limit) : null;
  const late =
    !done &&
    limit !== null &&
    (atMaturity ? month > limit : item.end_month !== null && item.end_month > limit);
  const flagged = late && state !== "paused";
  const status =
    state === "paused"
      ? "En pausa"
      : state === "done"
        ? "Saldada"
        : late
          ? atMaturity
            ? "Vencida"
            : "Fuera de plazo"
          : state === "wait"
            ? "Sin vencer"
            : copy[state];
  const shared = {
    state, status, done, late, fixed, atMaturity, byRate, limit,
    alert: state === "pend" || flagged,
    tone: flagged ? "ember" : item.kind === "income" ? "gold" : "tide",
    dashed: state === "paused" || state === "pend",
  } as const;

  if (!fixed)
    return {
      ...shared,
      big: eur(amount),
      sub: "al mes",
      line:
        state === "paused"
          ? "No cuenta este mes"
          : state === "pend"
            ? `${eur(pending)} sin ${item.kind === "income" ? "cobrar" : "pagar"}`
            : state === "ok"
              ? `${copy.settled} en ${monthName(month)}`
              : `Sin registrar en ${monthName(month)}`,
      fill:
        item.is_active && amount
          ? Math.min(100, (c(item.month_settled_amount) / amount) * 100)
          : 0,
      orbNote: copy.orb,
    };

  const base = byRate ? c(item.capital) : c(item.total_amount);
  const left = item.installments_left ?? 0;
  const gap = limit ? monthIndex(limit) - monthIndex(month) : 0;
  return {
    ...shared,
    big: owed >= 1_000_000 ? euros(owed) : eur(owed),
    sub: done
      ? `de ${euros(base)} · todo pagado`
      : atMaturity
        ? `de una vez · vence en ${limit ? monthLabel(monthIndex(limit)) : "—"}`
        : byRate
          ? `de capital, de ${euros(base)} · ${share(base - owed, base)} amortizado`
          : `quedan de ${euros(base)} · ${share(base - owed, base)} pagado`,
    line: done
      ? "Ya no debes nada"
      : atMaturity
        ? late
          ? `Venció hace ${span(-gap)}`
          : `Faltan ${span(gap)}`
        : `${eur(amount)}/mes · ${left === 1 ? "última cuota" : `${left} cuotas`}`,
    fill: base ? Math.min(100, (owed / base) * 100) : 0,
    orbNote: atMaturity
      ? "No tiene cuotas: el orbe sigue lleno hasta que la pagues."
      : byRate
        ? "Es el capital pendiente: baja con la parte de cada cuota que no es interés."
        : "El orbe se vacía con cada cuota pagada.",
  };
}

/** El filtro `b`: ingresos en pausa, deudas saldadas. */
const isB = (item: SourceDto, month: string) =>
  item.kind === "income" ? !item.is_active : sourceCard(item, month).done;
export const matchesStatus =
  (status: ShelfStatus, month: string) => (item: SourceDto) =>
    status === "all" || (status === "b") === isB(item, month);

/** Cuenta en las sumas del mes: ni en pausa ni saldada. */
const live = (month: string) => (item: SourceDto) =>
  item.is_active && !sourceCard(item, month).done;
export const monthlySum = (items: readonly SourceDto[], month: string) =>
  items.filter(live(month)).reduce((sum, item) => sum + c(item.amount), 0);

/** Lo que se registra con un pago normal: la cuota, o lo que queda si es menos. Un ingreso, lo que se espera este mes. */
export function usualPayment(item: SourceDto) {
  if (item.plan?.month.amount) return c(item.plan.month.amount);
  if (item.payoff_amount === null) return c(item.amount);
  const payoff = c(item.payoff_amount);
  return item.amount === null ? payoff : Math.min(c(item.amount), payoff);
}

export function sourcesSummary(
  kind: SourceKind,
  items: readonly SourceDto[],
  others: readonly SourceDto[],
  month: string,
) {
  const copy = sourcesCopy[kind];
  const active = items.filter(live(month));
  const monthly = monthlySum(items, month);
  const cross = monthlySum(others, month);
  const settled = items.reduce((sum, item) => sum + c(item.month_settled_amount), 0);
  const name = monthName(month);
  const eyebrow = `${plural(active.length, copy.active[0], copy.active[1])} · ${name} ${month.slice(0, 4)}`;
  const todo = items.filter((item) => sourceCard(item, month).state === "todo").length;
  if (kind === "income")
    return {
      eyebrow, todo,
      total: eur(monthly),
      stats: [
        { label: `Cobrado en ${name}`, value: eur(settled) },
        {
          label: "Por cobrar este mes",
          value: eur(
            active.reduce(
              (sum, item) => sum + Math.max(0, c(item.amount) - c(item.month_settled_amount)),
              0,
            ),
          ),
        },
        { label: "Tras tus cuotas", value: `${eur(monthly - cross)}/mes` },
      ],
      segments: active.map((item, index) => ({ name: item.name, share: c(item.amount), color: segmentColor(index) })),
    };
  const owing = items.filter((item) => c(item.remaining_amount) > 0);
  const ends = active.flatMap((item) => (item.end_month ? [item.end_month] : [])).sort();
  return {
    eyebrow, todo,
    total: eur(owing.reduce((sum, item) => sum + c(item.remaining_amount), 0)),
    stats: [
      { label: "Cuotas al mes", value: eur(monthly) },
      { label: `Pagado en ${name}`, value: eur(settled) },
      {
        label: "Libre de deudas en",
        value: ends.length ? monthLabel(monthIndex(ends.at(-1)!)) : "—",
      },
      { label: "De tus ingresos fijos", value: cross ? share(monthly, cross) : "—" },
    ],
    segments: owing.map((item, index) => ({
      name: item.name,
      share: c(item.remaining_amount),
      color: segmentColor(index),
    })),
  };
}

export interface SourceStat {
  label: string;
  value: string;
  note: string;
  alert?: boolean;
}
export interface SourceBar {
  label: string;
  /** Lo movido de verdad ese mes; si nada se ha movido, lo que está pendiente. */
  amount: number;
  tone: "current" | "above" | "below" | "even" | "pending" | "none";
  text: string;
}
export interface SourceCurve {
  /** Lo que quedaba tras cada mes con pagos; `x` en meses. */
  solid: { x: number; y: number }[];
  projection: { x: number; y: number }[];
  x0: number;
  x1: number;
  top: number;
  nowX: number;
  limitX: number | null;
  limitLabel: string;
  totalLabel: string;
  tip: string;
  ticks: string[];
  note: string;
  alert: boolean;
}
export interface SourceDetail {
  stats: SourceStat[];
  /** Ingresos y deudas sin fin: doce meses frente a lo previsto. */
  bars: SourceBar[] | null;
  expected: number;
  /** Deudas con capital: lo que queda y su proyección. */
  curve: SourceCurve | null;
  mix: { capital: number; interest: number; capitalText: string; interestText: string } | null;
}

export function sourceDetail(
  item: SourceDto,
  history: SourceHistory,
  month: string,
  /** Lo que entra fijo cada mes, para el peso. */
  income: number,
): SourceDetail {
  const copy = sourcesCopy[item.kind];
  const card = sourceCard(item, month);
  const now = monthIndex(month);
  const amount = c(item.amount);
  const owed = c(item.remaining_amount);
  const pending = c(item.pending_amount);
  const settled = c(item.settled_amount);
  const weight = income && card.state !== "paused" && !card.done ? share(amount, income) : "—";

  if (!card.fixed) {
    const byMonth = new Map(history.points.map((point) => [monthIndex(point.month), point]));
    const window = Array.from({ length: 12 }, (_, k) => now - 11 + k);
    const moved = window.map((index) => c(byMonth.get(index)?.settled ?? null));
    const total = moved.reduce((sum, value) => sum + value, 0);
    const months = moved.filter((value) => value > 0).length;
    const average = months ? Math.round(total / months) : 0;
    const diff = average - amount;
    return {
      curve: null,
      mix: null,
      expected: amount,
      bars: window.map((index, k) => {
        const point = byMonth.get(index);
        const waiting = point ? c(point.accrued) - c(point.settled) : 0;
        const value = moved[k]! || waiting;
        const label = shortMonth.format(at(index)).replace(".", "");
        return {
          label,
          amount: value,
          tone: !moved[k]
            ? waiting
              ? "pending"
              : "none"
            : index === now
              ? "current"
              : value > amount * 1.01
                ? "above"
                : value < amount * 0.99
                  ? "below"
                  : "even",
          text: `${label} ${value ? eur(value) + (moved[k] ? "" : " pendiente") : "nada"}`,
        };
      }),
      stats: [
        {
          label: `${copy.paid} en 12 meses`,
          value: eur(total),
          note: plural(months, "mes con movimientos", "meses con movimientos"),
        },
        {
          label: "Media por mes",
          value: months ? eur(average) : "—",
          note: !months
            ? "sin movimientos este año"
            : Math.abs(diff) < 50
              ? "justo lo previsto"
              : `${eur(Math.abs(diff))} por ${diff > 0 ? "encima" : "debajo"} de lo previsto`,
          alert: months > 0 && (item.kind === "income" ? diff <= -50 : diff >= 50),
        },
        {
          label: copy.pending,
          value: eur(pending),
          note: pending ? "registrado, pero aún no se ha movido el dinero" : "nada pendiente",
          alert: pending > 0,
        },
        {
          label: item.kind === "income" ? "Peso en tus ingresos" : "Peso en tus ingresos fijos",
          value: weight,
          note: !item.is_active
            ? "en pausa, ahora no cuenta"
            : item.kind === "income"
              ? "de lo que entra fijo cada mes"
              : "de lo que entra fijo cada mes se va aquí",
        },
      ],
    };
  }

  const capital = c(item.capital);
  const total = c(item.total_amount);
  const interest = c(item.interest_total);
  const limit = card.limit === null ? null : monthIndex(card.limit);
  const end = item.end_month === null ? null : monthIndex(item.end_month);
  const left = item.installments_left ?? 0;
  const gap = limit === null ? 0 : limit - now;
  let stats: SourceStat[];
  if (card.atMaturity) {
    stats = [
      {
        label: "A pagar al vencimiento",
        value: eur(owed),
        note: interest ? `${eur(interest)} son intereses` : "sin intereses",
      },
      {
        label: card.done ? "Vencía en" : "Vence en",
        value: limit === null ? "—" : monthLabel(limit),
        note: card.done
          ? "ya está saldada"
          : card.late
            ? `hace ${span(-gap)}`
            : `dentro de ${span(gap)}`,
        alert: card.late,
      },
      {
        label: "Pagado por adelantado",
        value: eur(settled),
        note: settled ? "se descuenta del pago final" : "nada todavía",
      },
      {
        label: "Para llegar, aparta",
        value: card.done ? "—" : eur(card.late ? owed : Math.round(owed / Math.max(1, gap))),
        note: card.done
          ? "nada que apartar"
          : card.late
            ? "ya ha vencido"
            : "cada mes hasta el vencimiento",
      },
    ];
  } else {
    const next = c(item.next_interest);
    const overdue = end !== null && limit !== null ? end - limit : 0;
    stats = [
      {
        label: "Cuota",
        value: eur(amount),
        note: card.done
          ? "ya no se paga"
          : card.byRate
            ? `la próxima: ${eur(next)} de intereses y ${eur(Math.max(0, usualPayment(item) - next))} de capital`
            : weight === "—"
              ? "cada mes"
              : `${weight} de tus ingresos fijos`,
      },
      {
        label: "Cuotas restantes",
        value: String(left),
        note: card.done
          ? "todas pagadas"
          : card.byRate
            ? `al ${rateText(item.interest_rate!)} anual`
            : `de ${eur(amount)} cada una`,
      },
      {
        label: "Fin previsto",
        value: card.done ? "Saldada" : end === null ? "—" : monthLabel(end),
        note: card.done
          ? "ya no debes nada"
          : limit === null
            ? "sin fecha límite"
            : overdue > 0
              ? `${span(overdue)} después de la fecha límite`
              : overdue === 0
                ? "justo en la fecha límite"
                : `${span(-overdue)} antes de la fecha límite`,
        alert: card.late,
      },
      card.byRate
        ? {
            label: "Intereses de toda la deuda",
            value: eur(interest),
            note: `pagados ${eur(c(item.interest_paid))} · faltan ${eur(Math.max(0, interest - c(item.interest_paid)))}`,
          }
        : {
            label: "Pagado hasta hoy",
            value: eur(settled),
            note: `${share(settled, total)} del total${pending ? ` · ${eur(pending)} pendientes` : ""}`,
          },
    ];
  }

  // Lo que quedaba tras cada mes: con tipo baja solo la parte de capital de cada pago.
  const base = card.byRate ? capital : total;
  const x0 = monthIndex(monthOf(item.created_at));
  const nowX = now + 0.65;
  let balance = base;
  const solid = [{ x: x0, y: base }];
  for (const point of history.points) {
    balance -= c(point.accrued) - (card.byRate ? c(point.interest) : 0);
    solid.push({ x: Math.max(x0, Math.min(nowX, monthIndex(point.month) + 0.5)), y: Math.max(0, balance) });
  }
  balance = Math.max(0, balance);
  solid.push({ x: nowX, y: balance });
  const first = now + (c(item.month_accrued_amount) > 0 ? 1 : 0);
  const projection =
    card.done || balance === 0
      ? []
      : card.atMaturity
        ? limit !== null && limit + 0.5 > nowX
          ? [{ x: nowX, y: balance }, { x: limit + 0.5, y: balance }]
          : []
        : card.byRate
          ? [
              { x: nowX, y: balance },
              ...projectInstallments(balance, Number(item.interest_rate), amount).balances.map(
                (y, k) => ({ x: first + k + 1, y }),
              ),
            ]
          : [{ x: nowX, y: balance }, { x: (end ?? now) + 1, y: 0 }];
  const xs = [...solid, ...projection].map((point) => point.x);
  const x1 = Math.max(...xs, now + 1, limit === null ? 0 : limit + 0.5);
  return {
    stats,
    bars: null,
    expected: amount,
    mix: {
      capital,
      interest,
      capitalText: euros(capital),
      interestText: interest
        ? `${euros(interest)} · ${share(interest, capital)} de sobrecoste${item.interest_rate ? ` · al ${rateText(item.interest_rate)}` : ""}`
        : "sin intereses",
    },
    curve: {
      solid, projection, x0, x1, nowX,
      top: Math.max(base, 1) * 1.12,
      limitX: limit === null ? null : limit + 0.5,
      limitLabel:
        limit === null
          ? ""
          : `${card.atMaturity ? "Vencimiento" : "Fecha límite"} · ${monthLabel(limit)}`,
      totalLabel: card.atMaturity
        ? `Al vencimiento ${euros(total)}`
        : card.byRate
          ? `Capital ${euros(capital)}`
          : `Total ${euros(total)}`,
      tip: card.done ? "Saldada" : `Quedan ${eur(balance)}`,
      ticks: [0, 0.25, 0.5, 0.75, 1].map((k) => monthLabel(Math.round(x0 + k * (x1 - x0)))),
      alert: card.late,
      note: card.done
        ? "Ya no debes nada de esta deuda."
        : card.atMaturity
          ? card.late
            ? "Esta deuda ya ha vencido."
            : `No hay cuotas: se paga entera en ${limit === null ? "su vencimiento" : monthLabel(limit)}${item.interest_rate ? ` y hasta entonces crece al ${rateText(item.interest_rate)} anual compuesto.` : "."}`
          : card.late && end !== null && limit !== null
            ? `A esta cuota terminarías ${span(end - limit)} después de la fecha límite: sube la cuota o aleja la fecha.`
            : end === null
              ? "Con lo ya registrado queda cubierta."
              : `A esta cuota la terminas en ${monthLabel(end)}, dentro de ${span(Math.max(1, end - now))}.${card.byRate ? " Pagar de más baja el capital y recorta intereses." : ""}`,
    },
  };
}

const longDay = new Intl.DateTimeFormat("es-ES", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Madrid",
});
/* Los datos con los que se apuntó, como pares de nombre y valor. */
export function sourceFacts(
  item: SourceDto,
  card: SourceCard,
  accountName: string,
  categoryName: string,
): [string, string][] {
  const monthly = `${formatMoney(item.amount ?? "0")} al mes`;
  const interest = item.interest_rate
    ? `${rateText(item.interest_rate)} anual${card.atMaturity ? " compuesto" : ""}`
    : item.interests
      ? `${formatMoney(item.interests)} en total`
      : "Sin intereses";
  const terms: [string, string][] =
    item.kind === "income"
      ? [["Importe", monthly]]
      : !card.fixed
        ? [["Cuota", monthly], ["Tipo", "Sin fin: se paga cada mes"]]
        : [
            ["Forma de pago", card.atMaturity ? "De una vez, al vencimiento" : "En cuotas mensuales"],
            ["Capital", formatMoney(item.capital ?? "0")],
            ["Intereses", interest],
            [
              card.atMaturity ? "Vencimiento" : "Fecha límite",
              item.time_limit ? longDay.format(new Date(item.time_limit)) : "Sin fecha",
            ],
          ];
  return [
    ["Cuenta", accountName],
    ["Categoría", categoryName],
    ...terms,
    ["Estado", card.done ? "Saldada" : item.is_active ? "Activo" : "En pausa"],
    ["Movimientos", String(item.transaction_count)],
  ];
}

export interface PendingLine {
  movement_id: string;
  line_id: string;
}
/* La línea que espera su cobro o su pago en un movimiento, para marcarla. */
export function pendingLine(movement: TransactionDto): PendingLine | null {
  const line = movement.splits.find((split) => split.state === "Pending");
  return line ? { movement_id: movement.id, line_id: line.id } : null;
}

/** Lo que se sabe de una deuda al escribirla: en céntimos, el tipo en porcentaje. */
export interface DebtDraft {
  atMaturity: boolean;
  capital: number;
  rate: number | null;
  interests: number;
  quota: number;
  /** Mes límite o de vencimiento, `YYYY-MM`. */
  limit: string | null;
}

/* Lo que el formulario enseña antes de guardar. Al editar cuentan los pagos ya hechos. */
export function planPreview(draft: DebtDraft, month: string, item?: SourceDto) {
  const accrued = c(item?.accrued_amount ?? null);
  const paidInterest = c(item?.interest_paid ?? null);
  const figures: DebtFigures | null = debtFigures(
    {
      payment_type: draft.atMaturity ? "maturity" : "installments",
      capital: draft.capital,
      interests: draft.rate ? null : draft.interests,
      rate: draft.rate,
      quota: draft.atMaturity ? null : draft.quota,
      created_month: item ? monthOf(item.created_at) : month,
      due_month: draft.limit,
    },
    {
      accrued,
      settled: c(item?.settled_amount ?? null),
      principal: accrued - paidInterest,
      interest: paidInterest,
      monthAccrued: c(item?.month_accrued_amount ?? null),
    },
    month,
  );
  if (!figures) return null;
  const interest = figures.interest_total ? ` (${eur(figures.interest_total)} de intereses)` : "";
  if (draft.atMaturity) {
    const gap = draft.limit ? monthIndex(draft.limit) - monthIndex(month) : 0;
    return {
      ...figures,
      late: false,
      text: `Al vencimiento pagarás ${eur(figures.total)}${figures.interest_total ? `, de los cuales ${eur(figures.interest_total)} son intereses` : ""}. Para llegar, aparta ${eur(Math.round(figures.payoff / Math.max(1, gap)))} al mes.`,
    };
  }
  const late =
    draft.limit !== null && figures.end_month !== null && figures.end_month > draft.limit;
  return {
    ...figures,
    late,
    text: figures.end_month
      ? `Devolverás ${eur(figures.total)}${interest} en ${plural(figures.installments_left, "cuota", "cuotas")} y terminarías en ${monthLabel(monthIndex(figures.end_month))}${late ? ", después de la fecha límite. Sube la cuota o aleja la fecha." : "."}`
      : `Devolverás ${eur(figures.total)}${interest}. Con lo ya registrado queda cubierta.`,
  };
}

/* Lo que el diálogo de pago explica según el importe escrito. */
export function accrueHint(item: SourceDto, amount: number, month: string) {
  const card = sourceCard(item, month);
  if (!card.fixed)
    return {
      alert: false,
      text: "Se crea un movimiento en Movimientos. Si lo dejas pendiente, el saldo de la cuenta no cambia hasta que lo marques.",
    };
  const payoff = c(item.payoff_amount);
  if (amount > payoff)
    return {
      alert: true,
      text: `Supera lo que queda de la deuda (${eur(payoff)}). Ajusta el importe.`,
    };
  if (card.atMaturity)
    return {
      alert: false,
      text: "Puedes pagarla entera o adelantar una parte: lo que adelantes se descuenta del pago final.",
    };
  const quota = c(item.amount);
  if (!card.byRate)
    return {
      alert: false,
      text:
        payoff <= quota
          ? `Es la última cuota: el importe ya está ajustado a los ${eur(payoff)} que quedan.`
          : `Después de esta cuota quedarán ${eur(Math.max(0, payoff - amount))}.`,
    };
  const paid = c(item.month_accrued_amount) > 0;
  const due = paid ? 0 : c(item.next_interest);
  const usual = Math.min(quota, payoff);
  const extra = amount - (paid ? 0 : usual);
  if (extra <= 0)
    return {
      alert: false,
      text: `De esta cuota, ${eur(Math.min(amount, due))} son intereses y ${eur(Math.max(0, amount - due))} bajan el capital. Si pagas de más, todo el extra baja capital.`,
    };
  // Se compara el cuadro que queda pagando solo la cuota con el que queda pagando esto.
  const owed = c(item.remaining_amount);
  const rate = Number(item.interest_rate);
  const after = (payment: number) =>
    projectInstallments(Math.max(0, owed - (payment - due)), rate, quota);
  const before = paid ? projectInstallments(owed, rate, quota) : after(usual);
  const next = after(amount);
  const months = before.count - next.count;
  return {
    alert: false,
    text: `Con ${eur(extra)} de más ahorras ${eur(Math.max(0, before.interest - next.interest))} en intereses${months > 0 ? ` y terminas ${span(months)} antes.` : "."}`,
  };
}
