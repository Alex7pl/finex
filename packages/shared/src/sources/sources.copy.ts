import type { SourceDto, SourceKind } from "../ledger/ledger.schema.js";

/* Las dos páginas son la misma; solo cambian estas palabras. */
export const sourcesCopy = {
  income: {
    path: "/incomes",
    section: "incomes",
    title: "Ingresos fijos | FineX",
    description: "Lo que entra cada mes, si ya ha llegado y cuánto queda tras tus cuotas.",
    many: "ingresos fijos",
    active: ["ingreso activo", "ingresos activos"],
    create: "Nuevo ingreso fijo",
    edit: "Cambiar",
    total: "Entra cada mes",
    shelf: "Ingresos fijos",
    all: "Todos",
    filterA: "Activos",
    filterB: "En pausa",
    add: "Añadir un ingreso",
    addHint: "Con su importe y su cuenta",
    empty: "Aún no tienes ingresos fijos. Añade el primero, por ejemplo tu nómina.",
    emptyFilter: "No hay ingresos que mostrar con este filtro.",
    ok: "Cobrado",
    todo: "Por registrar",
    pend: "Pendiente de cobro",
    paid: "Cobrado",
    settled: "Cobrado",
    accrue: "Registrar cobro",
    accrueTitle: "Registrar cobro de",
    accrueLabel: "Importe cobrado",
    settle: "Marcar cobrado",
    amountLabel: "Importe de cada mes",
    accountForm: "Llega a",
    accountAccrue: "Ha llegado a",
    submit: "Crear ingreso",
    deleteTitle: "Eliminar ingreso",
    bars: "Cobrado cada mes",
    movements: "Últimos cobros",
    pending: "Pendiente de cobro",
    orb: "El orbe se llena cuando el cobro del mes entra en la cuenta.",
    namePlaceholder: "Por ejemplo, Nómina",
    saved: "guardado",
  },
  debt: {
    path: "/debts",
    section: "debts",
    title: "Deudas | FineX",
    description: "Lo que debes, lo que pagas cada mes y cuándo terminas.",
    many: "deudas",
    active: ["deuda en curso", "deudas en curso"],
    create: "Nueva deuda",
    edit: "Cambiar",
    total: "Debes en total",
    shelf: "Deudas",
    all: "Todas",
    filterA: "En curso",
    filterB: "Saldadas",
    add: "Añadir una deuda",
    addHint: "Con su cuota o su vencimiento",
    empty: "Aún no tienes deudas apuntadas. Añade la primera: un préstamo, el alquiler, una compra a plazos.",
    emptyFilter: "No hay deudas que mostrar con este filtro.",
    ok: "Al día",
    todo: "Cuota por pagar",
    pend: "Cuota pendiente",
    paid: "Pagado",
    settled: "Pagada",
    accrue: "Pagar cuota",
    accrueTitle: "Pagar cuota de",
    accrueLabel: "Importe de la cuota",
    settle: "Marcar pagada",
    amountLabel: "Cuota de cada mes",
    accountForm: "Se paga desde",
    accountAccrue: "Sale de",
    submit: "Crear deuda",
    deleteTitle: "Eliminar deuda",
    bars: "Pagado cada mes",
    movements: "Últimos pagos",
    pending: "Pendiente de pago",
    orb: "El orbe se llena cuando pagas la cuota del mes.",
    namePlaceholder: "Por ejemplo, Préstamo del coche",
    saved: "guardada",
  },
} as const satisfies Record<SourceKind, Record<string, string | readonly string[]>>;

export const paymentModes = [
  { value: "quotas", label: "En cuotas" },
  { value: "end", label: "De una vez, al vencimiento" },
  { value: "open", label: "Sin fin, cada mes" },
] as const;
export const interestModes = [
  { value: "rate", label: "Con un tipo (%)" },
  { value: "amount", label: "Importe conocido" },
  { value: "none", label: "Sin intereses" },
] as const;

/** Lo que se avisa antes de eliminar; `canPause` si está activo y sin saldar. */
export function deleteWarning({ name, transaction_count: count }: SourceDto, canPause: boolean) {
  const movements =
    count === 0
      ? ""
      : count === 1
        ? " Su movimiento se conserva en Movimientos, solo pierde el vínculo."
        : ` Sus ${count} movimientos se conservan en Movimientos, solo pierden el vínculo.`;
  const pause = canPause
    ? " Si lo que quieres es que deje de contar por un tiempo, basta con pausarlo."
    : "";
  return `«${name}» dejará de aparecer aquí y en tu resumen.${movements}${pause}`;
}
