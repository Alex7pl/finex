import { Schema } from "effect";
import { BudgetDto } from "../budgets/budgets.schema.js";
import { command, done, isUuid, refuse, text } from "../commands.js";
import { planningCopy, type PlanningDirection } from "./planning.copy.js";
import { parseCreateForm } from "./planning.form.js";

const review = "Revisa el nombre y el importe.";
const gone = "Ya no existe.";

export function planningCommands(direction: PlanningDirection) {
  const copy = planningCopy[direction];
  return {
    "create-budget": command({ 400: review }, async (send, form) => {
      const parsed = parseCreateForm(direction, form);
      if (!parsed.ok) return refuse(parsed.message);
      const budget = await send("/budgets", BudgetDto, { method: "POST", body: parsed.body });
      return done(`${budget.name ?? copy.fallbackName} creado.`, { id: budget.id });
    }),

    "update-budget": command({ 400: review, 404: gone }, async (send, form) => {
      const id = text(form, "budget_id");
      if (!isUuid(id)) return refuse(gone);
      const parsed = parseCreateForm(direction, form);
      if (!parsed.ok) return refuse(parsed.message);
      const { name, limit, period } = parsed.body;
      // Un objetivo no elige periodo en el formulario, así que el suyo no se toca.
      const budget = await send(`/budgets/${id}`, BudgetDto, {
        method: "PATCH",
        body: direction === "saving" ? { name, limit } : { name, limit, period },
      });
      return done(`${budget.name ?? copy.fallbackName} actualizado.`, { id });
    }),

    "delete-budget": command({ 404: gone }, async (send, form) => {
      const id = text(form, "budget_id");
      if (!isUuid(id)) return refuse(gone);
      await send(`/budgets/${id}`, Schema.Unknown, { method: "DELETE" });
      return done(`${text(form, "budget_name") || copy.fallbackName} eliminado.`);
    }),
  };
}
