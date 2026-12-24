import { parseAmountInput } from "../accounts/accounts.form.js";
import { text, type Fields } from "../commands.js";
import { periodOptions, type PlanningDirection } from "./planning.copy.js";

export interface CreateBudgetBody {
  name: string;
  direction: PlanningDirection;
  limit: string;
  period: (typeof periodOptions)[number]["value"] | null;
  period_anchor?: string;
}

/* Un objetivo nunca se reinicia; un presupuesto de gasto siempre tiene periodo.
   La API admite ambos sin él, pero sin periodo no hay ritmo ni previsión que enseñar. */
export function parseCreateForm(
  direction: PlanningDirection,
  form: Fields,
): { ok: true; body: CreateBudgetBody } | { ok: false; message: string } {
  const name = text(form, "name");
  if (!name || name.length > 60)
    return { ok: false, message: "Ponle un nombre de hasta 60 caracteres." };
  const limit = parseAmountInput(text(form, "limit"));
  if (!limit)
    return {
      ok: false,
      message: "Escribe un importe mayor que cero, por ejemplo 250,00.",
    };
  if (direction === "saving")
    return { ok: true, body: { name, direction, limit, period: null } };
  const period = periodOptions.find(
    (option) => option.value === text(form, "period"),
  )?.value;
  if (!period)
    return { ok: false, message: "Elige cada cuánto se reinicia." };
  const anchor = text(form, "period_anchor");
  if (anchor && !/^\d{4}-\d{2}-\d{2}$/.test(anchor))
    return { ok: false, message: "Esa fecha no es válida." };
  return {
    ok: true,
    body: { name, direction, limit, period, ...(anchor ? { period_anchor: anchor } : {}) },
  };
}
