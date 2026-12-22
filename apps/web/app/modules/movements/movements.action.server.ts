import { data } from "react-router";
import { Schema } from "effect";
import { ApiError } from "@/libs/api-error.js";
import { mergeResponseCookies } from "@/libs/http.server.js";
import { isAccountColor } from "../accounts/accounts.form.js";
import { movementsApi, type MovementsApi } from "./movements.api.server.js";
import { movementPayload, parseDraft } from "./movements.form.js";
import type {
  MovementsActionData,
  MovementsIntent,
} from "./movements.types.js";

const isUuid = Schema.is(Schema.UUID);
const intents: readonly MovementsIntent[] = [
  "create-movement",
  "update-movement",
  "delete-movement",
  "settle",
  "set-category",
  "create-category",
  "update-category",
];

const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
};

function reply(
  intent: MovementsIntent,
  message: string,
  status = 400,
  headers?: Headers,
) {
  return data<MovementsActionData>(
    { ok: false, intent, message },
    { status, headers },
  );
}

/* Errores de la API que el formulario puede explicar; el resto lo gestiona la ruta. */
const apiMessages: Record<MovementsIntent, Partial<Record<number, string>>> = {
  "create-movement": {
    400: "No se pudo guardar el movimiento. Revisa las cuentas, los importes y a qué presupuesto u objetivo cuenta cada línea.",
  },
  "update-movement": {
    400: "No se pudo guardar el movimiento. Revisa las cuentas, los importes y a qué presupuesto u objetivo cuenta cada línea. Si paga una deuda, no puede superar lo que queda.",
    404: "Ese movimiento ya no existe. Recarga la página.",
  },
  "delete-movement": {
    404: "Ese movimiento ya no existe. Recarga la página.",
  },
  settle: {
    400: "No se pudo completar esa línea.",
    404: "Ese movimiento ya no existe. Recarga la página.",
  },
  "set-category": {
    400: "Esa categoría no sirve para este tipo de movimiento.",
    404: "El movimiento o la categoría ya no existen. Recarga la página.",
  },
  "create-category": {
    400: "No se pudo crear la categoría. Usa un nombre de hasta 100 caracteres.",
  },
  "update-category": {
    400: "Revisa el nombre y el color de la categoría.",
    404: "Esa categoría ya no existe. Recarga la página.",
  },
};

/* Reenvía las cookies renovadas en la primera llamada a la siguiente. */
export function forwardCookies(request: Request, headers: Headers) {
  const cookies = headers.getSetCookie();
  if (!cookies.length) return request;
  const forwarded = new Headers(request.headers);
  forwarded.set(
    "cookie",
    mergeResponseCookies(request.headers.get("cookie") ?? "", cookies),
  );
  return new Request(request.url, { headers: forwarded });
}

export function createMovementsAction(api: MovementsApi = movementsApi) {
  return async function movementsAction(request: Request) {
    const form = await request.formData();
    const intent = form.get("intent") as MovementsIntent;
    if (!intents.includes(intent)) throw new ApiError(400, "InvalidAction");
    const headers = new Headers();
    const keep = (source: Headers) => {
      for (const cookie of source.getSetCookie())
        headers.append("set-cookie", cookie);
    };
    const done = (message: string, extra: object = {}) =>
      data<MovementsActionData>(
        { ok: true, intent, message, ...extra },
        { headers },
      );
    try {
      if (intent === "create-movement" || intent === "update-movement") {
        const draft = parseDraft(text(form, "draft"));
        if (!draft) return reply(intent, "No se pudo leer el formulario. Vuelve a intentarlo.");
        const result = movementPayload(draft);
        if (!result.ok) return reply(intent, result.message);
        if (intent === "update-movement") {
          const id = text(form, "movement_id");
          if (!isUuid(id)) return reply(intent, "Ese movimiento no existe.");
          keep((await api.updateMovement(request, id, result.payload)).headers);
          return done("Cambios guardados.");
        }
        keep((await api.createMovement(request, result.payload)).headers);
        return done("Movimiento guardado.");
      }

      if (intent === "create-category") {
        const name = text(form, "name");
        const kind = text(form, "kind");
        if (!name || name.length > 100)
          return reply(intent, "Ponle a la categoría un nombre de hasta 100 caracteres.");
        if (kind !== "income" && kind !== "expense")
          return reply(intent, "Las transferencias no llevan categoría.");
        const created = await api.createCategory(request, { name, kind });
        keep(created.headers);
        // Desde el detalle, la categoría nueva se asigna al movimiento en el mismo paso.
        const movementId = text(form, "movement_id");
        if (isUuid(movementId))
          keep(
            (
              await api.setCategory(
                forwardCookies(request, headers),
                movementId,
                created.data.id,
              )
            ).headers,
          );
        return done(`Categoría ${created.data.name} creada.`, {
          category: { id: created.data.id, name: created.data.name },
        });
      }

      if (intent === "update-category") {
        const id = text(form, "category_id");
        const name = text(form, "name");
        const color = text(form, "color");
        if (!isUuid(id)) return reply(intent, "Esa categoría no existe.");
        if (!name || name.length > 100)
          return reply(intent, "Ponle a la categoría un nombre de hasta 100 caracteres.");
        // Sin color se conserva el que tenía.
        if (color && !isAccountColor(color))
          return reply(intent, "Elige uno de los colores.");
        const updated = await api.updateCategory(
          request,
          id,
          color ? { name, color } : { name },
        );
        keep(updated.headers);
        return done(`Categoría ${updated.data.name} actualizada.`);
      }

      const movementId = text(form, "movement_id");
      if (!isUuid(movementId)) return reply(intent, "Ese movimiento no existe.");

      if (intent === "delete-movement") {
        keep((await api.deleteMovement(request, movementId)).headers);
        return done("Movimiento eliminado.");
      }

      if (intent === "set-category") {
        const categoryId = text(form, "category_id");
        if (categoryId && !isUuid(categoryId))
          return reply(intent, "Esa categoría no existe.");
        keep((await api.setCategory(request, movementId, categoryId || null)).headers);
        return done(categoryId ? "Categoría cambiada." : "Categoría quitada.");
      }

      const lineId = text(form, "line_id");
      const movement = await api.getMovement(request, movementId);
      keep(movement.headers);
      if (!movement.data.splits.some((line) => line.id === lineId && line.state === "Pending"))
        return reply(intent, "Esa línea ya estaba completada.", 400, headers);
      // La API sustituye todas las líneas: se reenvían tal cual, con su presupuesto, y solo cambia la elegida.
      keep(
        (
          await api.settle(
            forwardCookies(request, headers),
            movementId,
            movement.data.splits.map((line) => ({
              account_id: line.account.id,
              amount: line.amount.replace(/^-/, ""),
              state: line.id === lineId ? "Completed" : line.state,
              budget_id: line.budget?.id ?? null,
            })),
          )
        ).headers,
      );
      return done(
        movement.data.kind === "income" ? "Marcado como cobrado." : "Marcado como pagado.",
      );
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      const message = apiMessages[intent][error.status];
      if (!message) throw error;
      keep(error.headers);
      return reply(intent, message, error.status, headers);
    }
  };
}

export const movementsAction = createMovementsAction();
