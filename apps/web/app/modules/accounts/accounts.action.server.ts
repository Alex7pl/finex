import { data } from "react-router";
import { Schema } from "effect";
import { ApiError } from "@/libs/api-error.js";
import { mergeResponseCookies } from "@/libs/http.server.js";
import { cents, formatMoney } from "../dashboard/dashboard-money.js";
import { accountsApi, type AccountsApi } from "./accounts.api.server.js";
import { isAccountColor, parseAmountInput } from "./accounts.form.js";
import type { AccountsActionData, AccountsIntent } from "./accounts.types.js";

const isUuid = Schema.is(Schema.UUID);
const intents: readonly AccountsIntent[] = [
  "create-account",
  "update-account",
  "transfer",
  "delete-account",
];

const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
};

function reply(
  intent: AccountsIntent,
  message: string,
  status = 400,
  headers?: Headers,
) {
  return data<AccountsActionData>(
    { ok: false, intent, message },
    { status, headers },
  );
}

/* Errores de la API que el formulario puede explicar; el resto lo gestiona la ruta. */
const apiMessages: Record<AccountsIntent, Partial<Record<number, string>>> = {
  "create-account": {
    400: "Revisa el nombre y el color de la cuenta.",
  },
  "update-account": {
    400: "Revisa el nombre y el color de la cuenta.",
    404: "Esa cuenta ya no existe.",
  },
  transfer: {
    400: "No se pudo hacer la transferencia. Revisa las cuentas y el importe.",
    404: "Una de las cuentas ya no existe. Recarga la página.",
  },
  "delete-account": {
    404: "Esa cuenta ya no existe.",
    409: "No se puede eliminar: la cuenta tiene movimientos, deudas, ingresos u objetivos asociados.",
  },
};

/* Reenvía las cookies renovadas en la primera llamada a la siguiente. */
function forwardCookies(request: Request, headers: Headers) {
  const cookies = headers.getSetCookie();
  if (!cookies.length) return request;
  const forwarded = new Headers(request.headers);
  forwarded.set(
    "cookie",
    mergeResponseCookies(request.headers.get("cookie") ?? "", cookies),
  );
  return new Request(request.url, { headers: forwarded });
}

export function createAccountsAction(api: AccountsApi = accountsApi) {
  return async function accountsAction(request: Request) {
    const form = await request.formData();
    const intent = form.get("intent") as AccountsIntent;
    if (!intents.includes(intent)) throw new ApiError(400, "InvalidAction");
    const headers = new Headers();
    try {
      if (intent === "create-account" || intent === "update-account") {
        const name = text(form, "name");
        const color = text(form, "color");
        if (!name || name.length > 60)
          return reply(intent, "Ponle a la cuenta un nombre de hasta 60 caracteres.");
        // Al editar, sin color se conserva el que tenía.
        const keepsColor = intent === "update-account" && !color;
        if (!keepsColor && !isAccountColor(color))
          return reply(intent, "Elige uno de los colores.");
        if (intent === "update-account") {
          const id = text(form, "account_id");
          if (!isUuid(id)) return reply(intent, "Esa cuenta no existe.");
          const updated = await api.updateAccount(
            request,
            id,
            keepsColor ? { name } : { name, color },
          );
          return data<AccountsActionData>(
            { ok: true, intent, message: `${updated.data.name} actualizada.` },
            { headers: updated.headers },
          );
        }
        const result = await api.createAccount(request, { name, color });
        return data<AccountsActionData>(
          { ok: true, intent, message: `${result.data.name} creada.` },
          { headers: result.headers },
        );
      }

      if (intent === "transfer") {
        const from = text(form, "from_account_id");
        const to = text(form, "to_account_id");
        const description = text(form, "description");
        const amount = parseAmountInput(text(form, "amount"));
        if (!isUuid(from) || !isUuid(to))
          return reply(intent, "Elige la cuenta de origen y la de destino.");
        if (from === to)
          return reply(intent, "El origen y el destino tienen que ser cuentas distintas.");
        if (!amount)
          return reply(intent, "Escribe un importe mayor que cero, por ejemplo 250,00.");
        if (description.length > 200)
          return reply(intent, "El concepto admite hasta 200 caracteres.");
        const origin = await api.getAccount(request, from);
        for (const cookie of origin.headers.getSetCookie())
          headers.append("set-cookie", cookie);
        if (cents(origin.data.balance) < cents(amount))
          return reply(
            intent,
            `No hay saldo suficiente en ${origin.data.name}: tiene ${formatMoney(origin.data.balance)}.`,
            400,
            headers,
          );
        const result = await api.createTransfer(
          forwardCookies(request, headers),
          {
            amount,
            description: description || null,
            from_account_id: from,
            to_account_id: to,
          },
        );
        for (const cookie of result.headers.getSetCookie())
          headers.append("set-cookie", cookie);
        return data<AccountsActionData>(
          {
            ok: true,
            intent,
            message: `${formatMoney(amount)} movidos a ${result.data.splits[0]?.account.name ?? "la cuenta de destino"}.`,
          },
          { headers },
        );
      }

      const accountId = text(form, "account_id");
      if (!isUuid(accountId)) return reply(intent, "Esa cuenta no existe.");
      const result = await api.deleteAccount(request, accountId);
      const name = text(form, "account_name");
      return data<AccountsActionData>(
        { ok: true, intent, message: `${name || "Cuenta"} eliminada.` },
        { headers: result.headers },
      );
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      const message = apiMessages[intent][error.status];
      if (!message) throw error;
      for (const cookie of error.headers.getSetCookie())
        headers.append("set-cookie", cookie);
      return reply(intent, message, error.status, headers);
    }
  };
}

export const accountsAction = createAccountsAction();
