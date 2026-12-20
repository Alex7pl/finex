import { data } from "react-router";
import { Schema } from "effect";
import { ApiError } from "@/libs/api-error.js";
import { forwardCookies } from "../movements/movements.action.server.js";
import { sourcesApi, type SourcesApi } from "./sources.api.server.js";
import { sourcesCopy } from "./sources.copy.js";
import { parseAccrueForm, parseSourceForm } from "./sources.form.js";
import { sourceCard, usualPayment } from "./sources.metrics.js";
import type { SourceKind, SourcesActionData, SourcesIntent } from "./sources.types.js";

const isUuid = Schema.is(Schema.UUID);
const intents: readonly SourcesIntent[] = [
  "save-source",
  "toggle-source",
  "delete-source",
  "accrue",
  "accrue-month",
];
const gone = "Ya no existe. Recarga la página.";

/* Errores de la API que el formulario puede explicar; el resto lo gestiona la ruta. */
const apiMessages: Record<SourcesIntent, Partial<Record<number, string>>> = {
  "save-source": {
    400: "No se pudo guardar. Revisa los importes: el total no puede quedar por debajo de lo ya registrado.",
    404: gone,
  },
  "toggle-source": { 404: gone },
  "delete-source": { 404: gone },
  accrue: {
    400: "No se pudo registrar. Revisa el importe: no puede superar lo que queda, y en pausa no se registran pagos.",
    404: gone,
  },
  "accrue-month": {},
};

const madridMonth = (now: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(now).slice(0, 7);

export function createSourcesAction(kind: SourceKind, api: SourcesApi = sourcesApi) {
  const copy = sourcesCopy[kind];
  return async function sourcesAction(request: Request, now = new Date()) {
    const form = await request.formData();
    const intent = form.get("intent") as SourcesIntent;
    if (!intents.includes(intent)) throw new ApiError(400, "InvalidAction");
    const headers = new Headers();
    const keep = (source: Headers) => {
      for (const cookie of source.getSetCookie()) headers.append("set-cookie", cookie);
    };
    const reply = (message: string, status = 400) =>
      data<SourcesActionData>({ ok: false, intent, message }, { status, headers });
    const done = (message: string, id?: string) =>
      data<SourcesActionData>({ ok: true, intent, message, id }, { headers });
    const month = madridMonth(now);
    try {
      if (intent === "accrue-month") {
        const list = await api.list(request, kind, month);
        keep(list.headers);
        const failed: string[] = [];
        let count = 0;
        // Uno a uno: cada pago es su propio movimiento, y el que falla no arrastra al resto.
        for (const item of list.data.items) {
          if (sourceCard(item, month).state !== "todo") continue;
          const amount = (usualPayment(item) / 100).toFixed(2);
          try {
            const result = await api.accrue(forwardCookies(request, headers), kind, item.id, {
              amount,
              splits: [{ account_id: item.account_id, amount, state: "Completed" }],
            });
            keep(result.headers);
            count += 1;
          } catch (error) {
            if (!(error instanceof ApiError) || error.status === 401) throw error;
            keep(error.headers);
            failed.push(item.name);
          }
        }
        if (failed.length)
          return reply(
            `${count ? `Registrados ${count}. ` : ""}No se pudo registrar: ${failed.join(", ")}.`,
          );
        return done(count ? `Mes registrado: ${count}.` : "No había nada por registrar.");
      }

      const id = form.get("source_id");
      const name = form.get("source_name");
      const label = typeof name === "string" && name ? name : copy.shelf;
      if (intent === "save-source") {
        const parsed = parseSourceForm(kind, form, month);
        if (!parsed.ok) return reply(parsed.message);
        if (id !== null && (typeof id !== "string" || !isUuid(id))) return reply(gone);
        const result = await api.save(
          request,
          kind,
          id ? parsed.body : { ...parsed.body, is_active: true },
          id ?? undefined,
        );
        keep(result.headers);
        return done(`${result.data.name}: ${copy.saved}.`, result.data.id);
      }
      if (typeof id !== "string" || !isUuid(id)) return reply(gone);
      if (intent === "toggle-source") {
        const active = form.get("active") === "true";
        keep((await api.save(request, kind, { is_active: active }, id)).headers);
        return done(active ? `${label} vuelve a contar.` : `${label}, en pausa.`);
      }
      if (intent === "delete-source") {
        keep((await api.remove(request, kind, id)).headers);
        return done(`${label}: eliminado. Sus movimientos siguen en Movimientos.`);
      }
      const parsed = parseAccrueForm(form);
      if (!parsed.ok) return reply(parsed.message);
      keep((await api.accrue(request, kind, id, parsed.body)).headers);
      return done(
        parsed.body.splits[0].state === "Pending" ? "Registrado como pendiente." : "Registrado.",
      );
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      const message = apiMessages[intent][error.status];
      if (!message) throw error;
      keep(error.headers);
      return reply(message, error.status);
    }
  };
}
