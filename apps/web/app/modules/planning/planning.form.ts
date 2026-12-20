import { parseAmountInput } from "../accounts/accounts.form.js";
import { periodOptions } from "./planning.copy.js";
import type { PlanningDirection } from "./planning.types.js";

export interface CreateBudgetBody {
  name: string;
  direction: PlanningDirection;
  limit: string;
  period: (typeof periodOptions)[number]["value"] | null;
}

/* Un objetivo nunca se reinicia; un presupuesto de gasto siempre tiene periodo.
   La API admite ambos sin él, pero sin periodo no hay ritmo ni previsión que enseñar. */
export function parseCreateForm(
  direction: PlanningDirection,
  form: FormData,
): { ok: true; body: CreateBudgetBody } | { ok: false; message: string } {
  const text = (name: string) => {
    const value = form.get(name);
    return typeof value === "string" ? value.trim() : "";
  };
  const name = text("name");
  if (!name || name.length > 60)
    return { ok: false, message: "Ponle un nombre de hasta 60 caracteres." };
  const limit = parseAmountInput(text("limit"));
  if (!limit)
    return {
      ok: false,
      message: "Escribe un importe mayor que cero, por ejemplo 250,00.",
    };
  if (direction === "saving")
    return { ok: true, body: { name, direction, limit, period: null } };
  const period = periodOptions.find(
    (option) => option.value === text("period"),
  )?.value;
  if (!period)
    return { ok: false, message: "Elige cada cuánto se reinicia." };
  return { ok: true, body: { name, direction, limit, period } };
}
