import type { BudgetDto } from "../budgets/budgets.schema.js";

/** `saving` es la página de Objetivos; `spending`, la de Presupuestos. */
export type PlanningDirection = BudgetDto["direction"];

/* Las dos páginas son la misma; solo cambian estas palabras. */
export const planningCopy = {
  saving: {
    path: "/goals",
    section: "goals",
    title: "Objetivos | FineX",
    description: "Lo que estás reuniendo, cuánto llevas y cuándo llegarás.",
    one: "objetivo",
    many: "objetivos",
    fallbackName: "Objetivo",
    create: "Nuevo objetivo",
    edit: "Editar objetivo",
    total: "Ahorrado en total",
    shelf: "Objetivos",
    filterA: "En curso",
    filterB: "Completados",
    add: "Añadir un objetivo",
    addHint: "Con su nombre y su meta",
    empty: "Aún no tienes objetivos. Crea el primero y verás cómo se llena.",
    emptyFilter: "No hay objetivos que mostrar con este filtro.",
    act: "Aportar",
    chart: "Evolución del ahorro",
    series: "Ahorrado",
    limit: "Objetivo",
    bars: "Aportaciones por mes",
    movements: "Últimas aportaciones",
    namePlaceholder: "Por ejemplo, Viaje a Japón",
    amountLabel: "Importe objetivo",
    submit: "Crear objetivo",
    submitting: "Creando…",
    deleteTitle: "Eliminar objetivo",
  },
  spending: {
    path: "/budgets",
    section: "budgets",
    title: "Presupuestos | FineX",
    description:
      "Cuánto te queda en cada uno, y si vas al ritmo de llegar a fin de periodo.",
    one: "presupuesto",
    many: "presupuestos",
    fallbackName: "Presupuesto",
    create: "Nuevo presupuesto",
    edit: "Editar presupuesto",
    total: "Disponible ahora",
    shelf: "Presupuestos",
    filterA: "Bajo control",
    filterB: "En riesgo",
    add: "Añadir un presupuesto",
    addHint: "Con su nombre y su límite",
    empty: "Aún no tienes presupuestos. Crea el primero y verás cómo se vacía.",
    emptyFilter: "No hay presupuestos que mostrar con este filtro.",
    act: "Registrar gasto",
    chart: "Evolución del gasto",
    series: "Gastado",
    limit: "Límite",
    bars: "Periodos anteriores",
    movements: "Últimos gastos",
    namePlaceholder: "Por ejemplo, Supermercado",
    amountLabel: "Límite de gasto",
    submit: "Crear presupuesto",
    submitting: "Creando…",
    deleteTitle: "Eliminar presupuesto",
  },
} as const satisfies Record<PlanningDirection, Record<string, string>>;

export const periodOptions = [
  { value: "monthly", label: "Mensual" },
  { value: "quarterly", label: "Trimestral" },
  { value: "yearly", label: "Anual" },
] as const;

export const periodLabel = (period: string | null) =>
  periodOptions.find((option) => option.value === period)?.label ??
  "Sin reinicio";

/** Any 1 January gives calendar months, quarters and years. */
export const calendarAnchor = (today: string) => `${today.slice(0, 4)}-01-01`;

const dayMonth = new Intl.DateTimeFormat("es-ES", {
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});
/** When a budget starts again, from the day its periods are counted from. */
export function resetNote(period: string | null, anchor: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(anchor)) return "";
  const day = Number(anchor.slice(8));
  const short = day > 28 ? ", o el último si el mes es más corto" : "";
  if (period === "monthly")
    return `Se reinicia el día ${day} de cada mes${short}.`;
  const date = dayMonth.format(new Date(`${anchor}T00:00:00Z`));
  return period === "quarterly"
    ? `Se reinicia cada tres meses, contando desde el ${date}.`
    : `Se reinicia cada año, el ${date}.`;
}

export const resetCopy = {
  one: "Reiniciar presupuesto",
  all: "Reiniciar todos",
  allTitle: "Reiniciar todos los presupuestos",
  submit: "Reiniciar hoy",
  submitting: "Reiniciando…",
  /** Sin nombre, habla de todos. */
  body: (name?: string) =>
    `${name ? `«${name}» empezará` : "Todos tus presupuestos empezarán"} hoy un periodo nuevo, y los siguientes se contarán desde esta fecha. ` +
    "Los movimientos se conservan.",
};
