import type { ShelfStatus } from "@finex/shared/planning/planning.metrics.js";

/* Las cuatro páginas con estantería (presupuestos, objetivos, ingresos fijos y deudas)
   guardan en su dirección el filtro y la tarjeta elegida. */
export const parseStatus = (value: string | null): ShelfStatus =>
  value === "a" || value === "b" ? value : "all";

export function shelfHref(
  path: string,
  { status, selected }: { status: ShelfStatus; selected?: string | null },
) {
  const params = new URLSearchParams();
  if (status !== "all") params.set("status", status);
  if (selected) params.set("selected", selected);
  return params.size ? `${path}?${params}` : path;
}
