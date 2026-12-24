import type {
  BudgetDto,
  BudgetHistory,
} from "../budgets/budgets.schema.js";
import { segmentColor } from "../charts.js";
import { cents, decimal, formatMoney } from "../money.js";
import { planningCopy } from "./planning.copy.js";

/* Todas las cifras derivadas de las dos páginas salen de aquí. Se trabaja en
   céntimos enteros; solo las previsiones (medias y proyecciones) se redondean. */

const toCents = (value: string) => Number(cents(value));
export const eur = (value: number) =>
  formatMoney(decimal(BigInt(Math.round(value))));
/** Euros sin céntimos, para ritmos y etiquetas cortas. */
export const euros = (value: number) =>
  `${Math.round(value / 100).toLocaleString("es-ES")} €`;
export const percent = (value: number) =>
  `${value.toLocaleString("es-ES", { maximumFractionDigits: 1 })} %`;
const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

const DAY = 86_400_000;
const utc = (date: string) => Date.parse(`${date.slice(0, 10)}T00:00:00Z`);
/** Días de calendario entre dos fechas `YYYY-MM-DD`, sin horas ni husos. */
const daysBetween = (from: string, to: string) =>
  Math.round((utc(to) - utc(from)) / DAY);
const monthIndex = (month: string) =>
  Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1;
const format = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("es-ES", { ...options, timeZone: "UTC" });
const monthYear = format({ month: "short", year: "numeric" });
const monthOnly = format({ month: "short" });
const dayMonth = format({ day: "numeric", month: "short" });
const ofIndex = (index: number) =>
  new Date(Date.UTC(Math.floor(index / 12), index % 12, 15));
/** "feb 2028" */
export const monthLabel = (index: number) => monthYear.format(ofIndex(index));

/** Dónde va hoy un periodo: día en curso y días que tiene. Nada si nunca se reinicia. */
export function periodProgress(budget: BudgetDto, today: string) {
  if (!budget.period_start || !budget.period_end) return null;
  const days = daysBetween(budget.period_start, budget.period_end) + 1;
  const day = Math.min(
    days,
    Math.max(1, daysBetween(budget.period_start, today) + 1),
  );
  return { day, days };
}

/** Completado (objetivo) o en riesgo (presupuesto, desde el 80 %): el filtro `b`. */
export const isFlagged = (budget: BudgetDto) =>
  budget.direction === "saving"
    ? toCents(budget.current) >= toCents(budget.limit)
    : budget.progress_percent >= 80;

/* Cómo queda un presupuesto u objetivo con otro importe, con lo que ya lleva. */
export function limitOutcome(budget: BudgetDto, limit: string) {
  const current = toCents(budget.current);
  const next = toCents(limit);
  const saving = budget.direction === "saving";
  const left = next - current;
  return {
    label: saving
      ? left > 0 ? "Al guardar te faltarán" : "Al guardar lo habrás completado"
      : left >= 0 ? "Al guardar te quedarán" : "Al guardar te habrás pasado",
    value: eur(saving && left <= 0 ? current : Math.abs(left)),
    note: `${eur(current)} de ${eur(next)}`,
    alert: !saving && left < 0,
  };
}

/** El filtro de las estanterías. `a`: en curso o activos. `b`: completados, en riesgo, en pausa o saldados. */
export type ShelfStatus = "all" | "a" | "b";
export const matchesStatus = (status: ShelfStatus) => (budget: BudgetDto) =>
  status === "all" || (status === "b") === isFlagged(budget);

export interface PlanningCard {
  status: string;
  /** Excedido o cerca del límite: se dice con palabras y con color. */
  alert: boolean;
  exceeded: boolean;
  big: string;
  sub: string;
  line: string;
  pending: string | null;
  /** Altura del orbe, 0–100: lo reunido en un objetivo, lo que queda en un presupuesto. */
  fill: number;
  /** Altura a la que debería estar hoy un presupuesto con periodo. */
  paceLevel: number | null;
}

export function planningCard(budget: BudgetDto, today: string): PlanningCard {
  const pendingCents = Math.abs(toCents(budget.pending));
  const pending = pendingCents ? `${eur(pendingCents)} pendientes` : null;
  const share = percent(budget.progress_percent);
  if (budget.direction === "saving") {
    const done = isFlagged(budget);
    return {
      status: done ? "Completado" : "En curso",
      alert: false,
      exceeded: false,
      big: formatMoney(budget.current),
      sub: `de ${formatMoney(budget.limit)} · ${share}`,
      line: done
        ? "Objetivo completado"
        : `Faltan ${formatMoney(budget.remaining)}`,
      pending,
      fill: Math.max(0, Math.min(100, budget.progress_percent)),
      paceLevel: null,
    };
  }
  const exceeded = toCents(budget.exceeded) > 0;
  const alert = isFlagged(budget);
  const progress = periodProgress(budget, today);
  return {
    status: exceeded ? "Excedido" : alert ? "Cerca del límite" : "Bajo control",
    alert,
    exceeded,
    big: exceeded
      ? `−${formatMoney(budget.exceeded)}`
      : formatMoney(budget.remaining),
    sub: `${exceeded ? "por encima de" : "quedan de"} ${formatMoney(budget.limit)}`,
    line: `Gastado ${formatMoney(budget.current)} · ${share}`,
    pending,
    fill: Math.max(0, 100 - budget.progress_percent),
    paceLevel:
      progress && !exceeded ? 100 * (1 - progress.day / progress.days) : null,
  };
}

export function planningSummary(items: readonly BudgetDto[]) {
  if (!items.length) return { segments: [], total: eur(0), stats: [] };
  const sum = (pick: (budget: BudgetDto) => string) =>
    items.reduce((total, budget) => total + toCents(pick(budget)), 0);
  const current = sum((budget) => budget.current);
  const limit = sum((budget) => budget.limit);
  const flagged = items.filter(isFlagged).length;
  const segments = items
    .map((budget, index) => ({
      name: budget.name ?? planningCopy[budget.direction].fallbackName,
      share: toCents(budget.current),
      color: segmentColor(index),
    }))
    .filter((segment) => segment.share > 0);
  if (items[0]?.direction === "spending") {
    return {
      segments,
      total: eur(sum((budget) => budget.remaining)),
      stats: [
        { label: "Presupuestado", value: euros(limit) },
        { label: "Gastado", value: eur(current) },
        { label: "En riesgo", value: `${flagged} de ${items.length}` },
      ],
    };
  }
  return {
    segments,
    total: eur(current),
    stats: [
      { label: "Meta conjunta", value: euros(limit) },
      {
        label: "Avance global",
        value: percent(limit ? Math.round((current * 1000) / limit) / 10 : 0),
      },
      { label: "Completados", value: `${flagged} de ${items.length}` },
    ],
  };
}

export interface DetailPoint {
  /** Posición en el eje, de 0 a `domain`. */
  x: number;
  /** Acumulado hasta aquí, en céntimos. */
  total: number;
  label: string;
  text: string;
}
export interface DetailStat {
  label: string;
  value: string;
  note: string;
  alert?: boolean;
}
export interface PlanningDetail {
  points: DetailPoint[];
  /** Escalonado día a día (periodo) o línea mes a mes (sin periodo). */
  stepped: boolean;
  domain: number;
  /** Hasta dónde llega lo real: hoy. */
  nowX: number;
  current: number;
  limit: number;
  forecast: { x: number; total: number } | null;
  /** Mes del primer movimiento, cuando no hay periodo: "ene 2026". */
  since: string | null;
  /** Dibuja el ritmo ideal, de cero al límite a lo largo del periodo. */
  ideal: boolean;
  ticks: string[];
  stats: DetailStat[];
  milestones: { label: string; when: string | null }[] | null;
  bars: { label: string; amount: number; current: boolean }[];
  /** Los periodos anteriores se comparan con el límite; las aportaciones, no. */
  barsAgainstLimit: boolean;
  barsNote: string;
}

function previousLabel(period: string | null, start: string) {
  if (period === "yearly") return start.slice(0, 4);
  // One that does not follow the calendar has no quarter number: the month it starts in.
  if (period === "quarterly" && /-(01|04|07|10)-01$/.test(start))
    return `T${Math.floor((Number(start.slice(5, 7)) - 1) / 3) + 1}`;
  return monthOnly.format(new Date(utc(start)));
}

export function planningDetail(
  budget: BudgetDto,
  history: BudgetHistory,
  today: string,
): PlanningDetail {
  const copy = planningCopy[budget.direction];
  const saving = budget.direction === "saving";
  const limit = toCents(budget.limit);
  const sign = (amount: number) => (amount < 0 === saving ? "−" : "+");
  const step = (amount: number, total: number) =>
    `${sign(amount)}${eur(Math.abs(amount))} · ${saving ? "total" : "van"} ${eur(total)}`;
  const amounts = history.points.map((point) => toCents(point.amount));
  const current = amounts.reduce((total, amount) => total + amount, 0);
  const fifths = (label: (fraction: number) => string) =>
    [0, 0.25, 0.5, 0.75, 1].map(label);

  if (history.granularity === "day") {
    const { day, days } = periodProgress(budget, today) ?? { day: 1, days: 1 };
    const start = history.period_start ?? today;
    let total = 0;
    const points = history.points.map((point, index) => {
      total += amounts[index]!;
      return {
        x: daysBetween(start, point.date) + 1,
        total,
        label: dayMonth.format(new Date(utc(point.date))),
        text: step(amounts[index]!, total),
      };
    });
    const left = days - day;
    const end = Math.round(current + (current / day) * left);
    const ideal = (limit * day) / days;
    const previous = history.previous.map((period) => ({
      label: previousLabel(budget.period, period.start),
      amount: toCents(period.amount),
      current: false,
    }));
    const over = previous.filter((period) => period.amount > limit).length;
    return {
      points,
      stepped: true,
      domain: days,
      nowX: day,
      current,
      limit,
      since: null,
      forecast: saving ? null : { x: days, total: end },
      ideal: !saving,
      ticks: fifths((fraction) =>
        dayMonth.format(
          new Date(utc(start) + Math.round(fraction * (days - 1)) * DAY),
        ),
      ),
      stats: saving
        ? []
        : [
            {
              label: "Disponible por día",
              value: eur(Math.max(0, limit - current) / Math.max(1, left)),
              note: left
                ? `durante ${plural(left, "día", "días")}`
                : "hoy es el último día",
            },
            {
              label: "Frente al ritmo ideal",
              value: `${current > ideal ? "+" : "−"}${eur(Math.abs(current - ideal))}`,
              note:
                current > ideal
                  ? "por encima de lo previsto para hoy"
                  : "por debajo de lo previsto para hoy",
              alert: current > ideal,
            },
            {
              label: "Previsión de cierre",
              value: eur(end),
              note:
                end > limit
                  ? `superaría el límite en ${eur(end - limit)}`
                  : "dentro del límite",
              alert: end > limit,
            },
          ],
      milestones: null,
      bars: [
        ...previous,
        {
          label: previousLabel(budget.period, start),
          amount: current,
          current: true,
        },
      ],
      barsAgainstLimit: !saving,
      barsNote: saving
        ? ""
        : previous.length
          ? previous.length === 1
            ? `${over ? "Te pasaste" : "No te pasaste"} del límite en el periodo anterior.`
            : `Te pasaste del límite en ${over} de los últimos ${previous.length} periodos.`
          : "Aquí verás cómo cierras cada periodo.",
    };
  }

  // Sin periodo: un punto por mes, desde el primero hasta el mes en curso.
  const thisMonth = monthIndex(today);
  const first = history.points.length
    ? monthIndex(history.points[0]!.date)
    : thisMonth;
  const months = thisMonth - first + 1;
  const monthly = Array.from({ length: months }, () => 0);
  history.points.forEach((point, index) => {
    monthly[monthIndex(point.date) - first] = amounts[index]!;
  });
  let total = 0;
  const totals = monthly.map((amount) => (total += amount));
  const points = history.points.map((point, index) => {
    const at = monthIndex(point.date) - first;
    return {
      x: at + 1,
      total: totals[at]!,
      label: monthLabel(first + at),
      text: step(amounts[index]!, totals[at]!),
    };
  });
  const pace = current / months;
  const done = saving && current >= limit;
  const monthsLeft = pace > 0 ? Math.ceil((limit - current) / pace) : 0;
  const ahead =
    saving && !done && pace > 0
      ? Math.min(monthsLeft, Math.max(3, Math.ceil(months * 0.6)))
      : 0;
  const domain = Math.max(3, months + ahead);
  const best = monthly.indexOf(Math.max(...monthly));
  const reached = (share: number) => {
    const at = totals.findIndex((value) => value >= (limit * share) / 100);
    return at < 0 ? null : monthLabel(first + at);
  };
  const empty = history.points.length === 0;
  const stats: DetailStat[] = [
    {
      label: saving ? "Ritmo medio" : "Gasto medio",
      value: empty ? "—" : `${euros(pace)}/mes`,
      note: empty
        ? "sin movimientos todavía"
        : `en ${plural(months, "mes", "meses")}`,
    },
    {
      label: saving ? "Mejor mes" : "Mes de más gasto",
      value: empty ? "—" : euros(monthly[best]!),
      note: empty ? "sin movimientos todavía" : monthLabel(first + best),
    },
  ];
  if (done)
    stats.push({
      label: "Completado en",
      value: reached(100)!,
      note: `tras ${plural(totals.findIndex((value) => value >= limit) + 1, "mes", "meses")} ahorrando`,
    });
  else if (saving)
    stats.push({
      label: "Llegada estimada",
      value: pace > 0 ? monthLabel(thisMonth + monthsLeft) : "—",
      note:
        pace > 0
          ? `a este ritmo, en ${plural(monthsLeft, "mes", "meses")}`
          : "haz tu primera aportación",
    });
  const shown = monthly.slice(-8);
  return {
    points,
    stepped: false,
    domain,
    nowX: months,
    current,
    limit,
    since: empty ? null : monthLabel(first),
    forecast: ahead
      ? { x: months + ahead, total: Math.min(limit, current + pace * ahead) }
      : null,
    ideal: false,
    ticks: fifths((fraction) =>
      monthLabel(first - 1 + Math.round(fraction * domain)),
    ),
    stats,
    milestones: saving
      ? [25, 50, 75, 100].map((share) => ({
          label: `${share} %`,
          when: reached(share),
        }))
      : null,
    bars: shown.map((amount, index) => ({
      label: monthOnly.format(ofIndex(first + months - shown.length + index)),
      amount,
      current: index === shown.length - 1,
    })),
    barsAgainstLimit: false,
    barsNote: empty
      ? `Aquí verás ${saving ? "cuánto aportas" : "cuánto gastas"} cada mes.`
      : `El mes en curso va en oro. ${copy.series} hasta hoy: ${eur(current)}.`,
  };
}
