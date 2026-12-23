import { Schema } from "effect";
import { command, done, errorStatus, isUuid, refuse, text } from "../commands.js";
import { madridMonth } from "../dates.js";
import { SourceDto, SourceList, type SourceKind } from "../ledger/ledger.schema.js";
import { TransactionDto } from "../transactions/transactions.schema.js";
import { sourcesCopy } from "./sources.copy.js";
import { parseAccrueForm, parseSourceForm, type AccrueBody } from "./sources.form.js";
import { sourceCard, usualPayment } from "./sources.metrics.js";

const gone = "Ya no existe.";

export function sourcesCommands(kind: SourceKind) {
  const copy = sourcesCopy[kind];
  return {
    /* Crea, o cambia el que lleva `source_id`. */
    "save-source": command(
      {
        400: "No se pudo guardar. Revisa los importes: el total no puede quedar por debajo de lo ya registrado.",
        404: gone,
      },
      async (send, form, now) => {
        const parsed = parseSourceForm(kind, form, madridMonth(now));
        if (!parsed.ok) return refuse(parsed.message);
        const id = text(form, "source_id");
        if (id && !isUuid(id)) return refuse(gone);
        const source = await send(id ? `${copy.path}/${id}` : copy.path, SourceDto, {
          method: id ? "PATCH" : "POST",
          body: id ? parsed.body : { ...parsed.body, is_active: true },
        });
        return done(`${source.name}: ${copy.saved}.`, { id: source.id });
      },
    ),

    "toggle-source": command({ 404: gone }, async (send, form) => {
      const id = text(form, "source_id");
      if (!isUuid(id)) return refuse(gone);
      const is_active = text(form, "active") === "true";
      const source = await send(`${copy.path}/${id}`, SourceDto, { method: "PATCH", body: { is_active } });
      return done(is_active ? `${source.name} vuelve a contar.` : `${source.name}, en pausa.`);
    }),

    "delete-source": command({ 404: gone }, async (send, form) => {
      const id = text(form, "source_id");
      if (!isUuid(id)) return refuse(gone);
      await send(`${copy.path}/${id}`, Schema.Unknown, { method: "DELETE" });
      return done(
        `${text(form, "source_name") || copy.shelf}: eliminado. Sus movimientos siguen en Movimientos.`,
      );
    }),

    accrue: command(
      {
        400: "No se pudo registrar. Revisa el importe: no puede superar lo que queda, y en pausa no se registran pagos.",
        404: gone,
      },
      async (send, form) => {
        const id = text(form, "source_id");
        if (!isUuid(id)) return refuse(gone);
        const parsed = parseAccrueForm(form);
        if (!parsed.ok) return refuse(parsed.message);
        await send(`${copy.path}/${id}/accrue`, TransactionDto, { method: "POST", body: parsed.body });
        return done(
          parsed.body.splits[0].state === "Pending" ? "Registrado como pendiente." : "Registrado.",
        );
      },
    ),

    /* Registra el pago normal de todo lo que falta este mes. */
    "accrue-month": command({}, async (send, _form, now) => {
      const month = madridMonth(now);
      const { items } = await send(`${copy.path}?month=${month}`, SourceList);
      const failed: string[] = [];
      let count = 0;
      // Uno a uno: cada pago es su propio movimiento, y el que falla no arrastra al resto.
      for (const item of items) {
        if (sourceCard(item, month).state !== "todo") continue;
        const amount = (usualPayment(item) / 100).toFixed(2);
        const body: AccrueBody = {
          amount,
          splits: [{ account_id: item.account_id, amount, state: "Completed" }],
        };
        try {
          await send(`${copy.path}/${item.id}/accrue`, TransactionDto, { method: "POST", body });
          count += 1;
        } catch (error) {
          const status = errorStatus(error);
          if (status === null || status === 401) throw error;
          failed.push(item.name);
        }
      }
      if (failed.length)
        return refuse(
          `${count ? `Registrados ${count}. ` : ""}No se pudo registrar: ${failed.join(", ")}.`,
        );
      return done(count ? `Mes registrado: ${count}.` : "No había nada por registrar.");
    }),
  };
}
