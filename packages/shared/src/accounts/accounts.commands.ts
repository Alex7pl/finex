import { Schema } from "effect";
import { command, done, isUuid, refuse, text } from "../commands.js";
import { cents, formatMoney } from "../money.js";
import { TransactionDto } from "../transactions/transactions.schema.js";
import { isAccountColor, parseAmountInput } from "./accounts.form.js";
import { UpdatedAccount } from "./accounts.schema.js";

const review = "Revisa el nombre y el color de la cuenta.";
const gone = "Esa cuenta ya no existe.";

function accountProblem(name: string, color: string, keepsColor = false) {
  if (!name || name.length > 60) return "Ponle a la cuenta un nombre de hasta 60 caracteres.";
  return keepsColor || isAccountColor(color) ? null : "Elige uno de los colores.";
}

export const accountsCommands = {
  "create-account": command({ 400: review }, async (send, form) => {
    const name = text(form, "name");
    const color = text(form, "color");
    const problem = accountProblem(name, color);
    if (problem) return refuse(problem);
    const account = await send("/accounts", UpdatedAccount, { method: "POST", body: { name, color } });
    return done(`${account.name} creada.`);
  }),

  "update-account": command({ 400: review, 404: gone }, async (send, form) => {
    const name = text(form, "name");
    const color = text(form, "color");
    // Sin color se conserva el que tenía.
    const problem = accountProblem(name, color, !color);
    if (problem) return refuse(problem);
    const id = text(form, "account_id");
    if (!isUuid(id)) return refuse("Esa cuenta no existe.");
    const account = await send(`/accounts/${id}`, UpdatedAccount, {
      method: "PATCH",
      body: color ? { name, color } : { name },
    });
    return done(`${account.name} actualizada.`);
  }),

  transfer: command(
    {
      400: "No se pudo hacer la transferencia. Revisa las cuentas y el importe.",
      404: "Una de las cuentas ya no existe.",
    },
    async (send, form) => {
      const from = text(form, "from_account_id");
      const to = text(form, "to_account_id");
      const description = text(form, "description");
      const amount = parseAmountInput(text(form, "amount"));
      if (!isUuid(from) || !isUuid(to)) return refuse("Elige la cuenta de origen y la de destino.");
      if (from === to) return refuse("El origen y el destino tienen que ser cuentas distintas.");
      if (!amount) return refuse("Escribe un importe mayor que cero, por ejemplo 250,00.");
      if (description.length > 200) return refuse("El concepto admite hasta 200 caracteres.");
      const origin = await send(`/accounts/${from}`, UpdatedAccount);
      if (cents(origin.balance) < cents(amount))
        return refuse(`No hay saldo suficiente en ${origin.name}: tiene ${formatMoney(origin.balance)}.`);
      // La API admite varios destinos; aquí todo el importe va a una cuenta.
      const transfer = await send("/transactions", TransactionDto, {
        method: "POST",
        body: {
          type: "transfer",
          amount,
          description: description || null,
          from_account_id: from,
          splits: [{ account_id: to, amount }],
        },
      });
      return done(
        `${formatMoney(amount)} movidos a ${transfer.splits[0]?.account.name ?? "la cuenta de destino"}.`,
      );
    },
  ),

  "delete-account": command(
    {
      404: gone,
      409: "No se puede eliminar: la cuenta tiene movimientos, deudas, ingresos u objetivos asociados.",
    },
    async (send, form) => {
      const id = text(form, "account_id");
      if (!isUuid(id)) return refuse("Esa cuenta no existe.");
      await send(`/accounts/${id}`, Schema.Unknown, { method: "DELETE" });
      return done(`${text(form, "account_name") || "Cuenta"} eliminada.`);
    },
  ),
};
