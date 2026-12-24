import { Schema } from "effect";
import { isAccountColor } from "../accounts/accounts.form.js";
import { CategoryDto } from "../categories/categories.schema.js";
import { command, done, isUuid, refuse, text, type Fields } from "../commands.js";
import { TransactionDetail } from "../transactions/transactions.schema.js";
import { movementPayload, parseDraft, type MovementPayload } from "./movements.form.js";

const notFound = "Ese movimiento no existe.";
const gone = "Ese movimiento ya no existe.";
const review =
  "No se pudo guardar el movimiento. Revisa las cuentas, los importes y a qué presupuesto u objetivo cuenta cada línea.";
const nameHelp = "Ponle a la categoría un nombre de hasta 100 caracteres.";

/** Lo que se hace con una línea pendiente, según el movimiento. */
export const settleCopy = {
  income: "Marcar como cobrado",
  expense: "Marcar como pagado",
  transfer: "Marcar como hecho",
} as const;

const setCategory = (category_id: string | null) => ({
  method: "PATCH" as const,
  body: { category_id },
});

function readDraft(form: Fields): { ok: true; payload: MovementPayload } | { ok: false; message: string } {
  const draft = parseDraft(text(form, "draft"));
  return draft
    ? movementPayload(draft)
    : { ok: false, message: "No se pudo leer el formulario. Vuelve a intentarlo." };
}

export const movementsCommands = {
  "create-movement": command({ 400: review }, async (send, form) => {
    const draft = readDraft(form);
    if (!draft.ok) return refuse(draft.message);
    await send("/transactions", TransactionDetail, { method: "POST", body: draft.payload });
    return done("Movimiento guardado.");
  }),

  "update-movement": command(
    { 400: `${review} Si paga una deuda, no puede superar lo que queda.`, 404: gone },
    async (send, form) => {
      const draft = readDraft(form);
      if (!draft.ok) return refuse(draft.message);
      const id = text(form, "movement_id");
      if (!isUuid(id)) return refuse(notFound);
      await send(`/transactions/${id}`, TransactionDetail, { method: "PUT", body: draft.payload });
      return done("Cambios guardados.");
    },
  ),

  "delete-movement": command({ 404: gone }, async (send, form) => {
    const id = text(form, "movement_id");
    if (!isUuid(id)) return refuse(notFound);
    await send(`/transactions/${id}`, Schema.Unknown, { method: "DELETE" });
    return done("Movimiento eliminado.");
  }),

  /* Marca como hecha una línea pendiente, o todas si no se dice cuál. */
  settle: command({ 400: "No se pudo completar esa línea.", 404: gone }, async (send, form) => {
    const id = text(form, "movement_id");
    if (!isUuid(id)) return refuse(notFound);
    const lineId = text(form, "line_id");
    const movement = await send(`/transactions/${id}`, TransactionDetail);
    const chosen = movement.splits.find((line) => line.id === lineId);
    // Lo que llega a una cuenta llega de una vez, aunque sus líneas cuenten para objetivos distintos.
    const together = (line: (typeof movement.splits)[number]) =>
      !lineId ||
      line.id === lineId ||
      (movement.kind !== "expense" && line.account.id === chosen?.account.id);
    if (!(lineId ? chosen?.state === "Pending" : movement.state !== "Completed"))
      return refuse("Ya estaba completado.");
    // La API sustituye todas las líneas: se reenvían tal cual, con su presupuesto.
    await send(`/transactions/${id}/splits`, TransactionDetail, {
      method: "PUT",
      body: {
        splits: movement.splits.map((line) => ({
          account_id: line.account.id,
          amount: line.amount.replace(/^-/, ""),
          state: together(line) ? "Completed" : line.state,
          budget_id: line.budget?.id ?? null,
        })),
      },
    });
    return done(`${settleCopy[movement.kind]}.`.replace("Marcar", "Marcado"));
  }),

  "set-category": command(
    {
      400: "Esa categoría no sirve para este tipo de movimiento.",
      404: "El movimiento o la categoría ya no existen.",
    },
    async (send, form) => {
      const id = text(form, "movement_id");
      if (!isUuid(id)) return refuse(notFound);
      const category = text(form, "category_id");
      if (category && !isUuid(category)) return refuse("Esa categoría no existe.");
      await send(`/transactions/${id}/category`, TransactionDetail, setCategory(category || null));
      return done(category ? "Categoría cambiada." : "Categoría quitada.");
    },
  ),

  "create-category": command(
    { 400: "No se pudo crear la categoría. Usa un nombre de hasta 100 caracteres." },
    async (send, form) => {
      const name = text(form, "name");
      const kind = text(form, "kind");
      if (!name || name.length > 100) return refuse(nameHelp);
      if (kind !== "income" && kind !== "expense")
        return refuse("Las transferencias no llevan categoría.");
      const category = await send("/categories", CategoryDto, { method: "POST", body: { name, kind } });
      // Desde el detalle, la categoría nueva se asigna al movimiento en el mismo paso.
      const movement = text(form, "movement_id");
      if (isUuid(movement))
        await send(`/transactions/${movement}/category`, TransactionDetail, setCategory(category.id));
      return done(`Categoría ${category.name} creada.`, {
        category: { id: category.id, name: category.name },
      });
    },
  ),

  "update-category": command(
    { 400: "Revisa el nombre y el color de la categoría.", 404: "Esa categoría ya no existe." },
    async (send, form) => {
      const id = text(form, "category_id");
      const name = text(form, "name");
      const color = text(form, "color");
      if (!isUuid(id)) return refuse("Esa categoría no existe.");
      if (!name || name.length > 100) return refuse(nameHelp);
      // Sin color se conserva el que tenía.
      if (color && !isAccountColor(color)) return refuse("Elige uno de los colores.");
      const category = await send(`/categories/${id}`, CategoryDto, {
        method: "PATCH",
        body: color ? { name, color } : { name },
      });
      return done(`Categoría ${category.name} actualizada.`);
    },
  ),
};
