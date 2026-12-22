import { data } from "react-router";
import { Schema } from "effect";
import { ApiError } from "@/libs/api-error.js";
import { planningCopy } from "./planning.copy.js";
import { parseCreateForm } from "./planning.form.js";
import { planningApi, type PlanningApi } from "./planning.api.server.js";
import type {
  PlanningActionData,
  PlanningDirection,
  PlanningIntent,
} from "./planning.types.js";

const isUuid = Schema.is(Schema.UUID);
const intents: readonly PlanningIntent[] = [
  "create-budget",
  "update-budget",
  "delete-budget",
];

/* Errores de la API que el formulario puede explicar; el resto lo gestiona la ruta. */
const apiMessages: Record<PlanningIntent, Partial<Record<number, string>>> = {
  "create-budget": { 400: "Revisa el nombre y el importe." },
  "update-budget": {
    400: "Revisa el nombre y el importe.",
    404: "Ya no existe. Recarga la página.",
  },
  "delete-budget": { 404: "Ya no existe. Recarga la página." },
};

export function createPlanningAction(
  direction: PlanningDirection,
  api: PlanningApi = planningApi,
) {
  const copy = planningCopy[direction];
  return async function planningAction(request: Request) {
    const form = await request.formData();
    const intent = form.get("intent") as PlanningIntent;
    if (!intents.includes(intent)) throw new ApiError(400, "InvalidAction");
    const reply = (message: string, status = 400, headers?: Headers) =>
      data<PlanningActionData>(
        { ok: false, intent, message },
        { status, headers },
      );
    try {
      if (intent === "create-budget") {
        const parsed = parseCreateForm(direction, form);
        if (!parsed.ok) return reply(parsed.message);
        const result = await api.createBudget(request, parsed.body);
        return data<PlanningActionData>(
          {
            ok: true,
            intent,
            message: `${result.data.name ?? copy.fallbackName} creado.`,
            id: result.data.id,
          },
          { headers: result.headers },
        );
      }
      const id = form.get("budget_id");
      if (typeof id !== "string" || !isUuid(id))
        return reply("Ya no existe. Recarga la página.");
      if (intent === "update-budget") {
        const parsed = parseCreateForm(direction, form);
        if (!parsed.ok) return reply(parsed.message);
        const { name, limit, period } = parsed.body;
        // Un objetivo no elige periodo en el formulario, así que el suyo no se toca.
        const result = await api.updateBudget(
          request,
          id,
          direction === "saving" ? { name, limit } : { name, limit, period },
        );
        return data<PlanningActionData>(
          {
            ok: true,
            intent,
            message: `${result.data.name ?? copy.fallbackName} actualizado.`,
            id,
          },
          { headers: result.headers },
        );
      }
      const result = await api.deleteBudget(request, id);
      const name = form.get("budget_name");
      return data<PlanningActionData>(
        {
          ok: true,
          intent,
          message: `${typeof name === "string" && name ? name : copy.fallbackName} eliminado.`,
        },
        { headers: result.headers },
      );
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      const message = apiMessages[intent][error.status];
      if (!message) throw error;
      return reply(message, error.status, error.headers);
    }
  };
}
