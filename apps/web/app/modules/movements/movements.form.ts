import { Schema } from "effect";
import { parseAmountInput } from "../accounts/accounts.form.js";
import { cents, decimal } from "../dashboard/dashboard-money.js";

/* Formulario de «Nuevo movimiento». Las mismas reglas deciden si el botón de
   guardar está activo y lo que acepta la acción del servidor. */

export type MovementType = "expense" | "income" | "transfer";
export interface MovementLine {
  account: string;
  /** Lo que escribe la persona; la última línea se calcula sola. */
  amount: string;
  budget: string;
  pending: boolean;
}
export interface MovementDraft {
  type: MovementType;
  total: string;
  description: string;
  /** Cuenta de la que sale una transferencia. */
  from: string;
  lines: readonly MovementLine[];
  category: string | null;
}

export type MovementPayload =
  | {
      type: "expense" | "income";
      amount: string;
      description: string | null;
      category_id: string | null;
      splits: { account_id: string; amount: string; state: "Pending" | "Completed"; budget_id: string | null }[];
    }
  | {
      type: "transfer";
      amount: string;
      description: string | null;
      from_account_id: string;
      splits: { account_id: string; amount: string; budget_id: string | null }[];
    };

const isUuid = Schema.is(Schema.UUID);

/* Importe de cada línea en céntimos. La última se lleva lo que falta hasta el total;
   `null` es un importe sin escribir o mal escrito. */
export function lineAmounts(draft: MovementDraft): (bigint | null)[] {
  const total = parseAmountInput(draft.total);
  const typed = draft.lines.slice(0, -1).map((line) => {
    const amount = parseAmountInput(line.amount);
    return amount ? cents(amount) : null;
  });
  const used = typed.reduce<bigint>((sum, amount) => sum + (amount ?? 0n), 0n);
  return [...typed, total ? cents(total) - used : null];
}

/* Convierte el borrador en lo que espera la API, o explica qué falta. */
export function movementPayload(
  draft: MovementDraft,
): { ok: true; payload: MovementPayload } | { ok: false; message: string } {
  const fail = (message: string) => ({ ok: false as const, message });
  const total = parseAmountInput(draft.total);
  if (!total) return fail("Escribe el importe total, por ejemplo 250,00.");
  const description = draft.description.trim();
  if (description.length > 200)
    return fail("El concepto admite hasta 200 caracteres.");
  if (!draft.lines.length || draft.lines.length > 50)
    return fail("Añade al menos una línea.");
  if (draft.lines.some((line) => !isUuid(line.account)))
    return fail("Elige la cuenta de cada línea.");
  if (draft.lines.some((line) => line.budget && !isUuid(line.budget)))
    return fail("Ese presupuesto u objetivo no existe.");
  const amounts = lineAmounts(draft);
  if (amounts.slice(0, -1).some((amount) => amount === null))
    return fail("Escribe el importe de cada línea.");
  const rest = amounts.at(-1)!;
  if (rest === null || rest <= 0n)
    return fail(
      draft.lines.length > 1
        ? "Las líneas suman más que el total. Baja alguna o quita una línea."
        : "Escribe el importe total.",
    );
  const lines = draft.lines.map((line, index) => ({
    account_id: line.account,
    amount: decimal(amounts[index]!),
    budget_id: line.budget || null,
    pending: line.pending,
  }));
  if (draft.type === "transfer") {
    if (!isUuid(draft.from)) return fail("Elige de qué cuenta sale el dinero.");
    const accounts = lines.map((line) => line.account_id);
    if (accounts.includes(draft.from))
      return fail("El dinero no puede volver a la cuenta de la que sale.");
    if (new Set(accounts).size !== accounts.length)
      return fail("Cada línea tiene que ir a una cuenta distinta.");
    return {
      ok: true,
      payload: {
        type: "transfer",
        amount: total,
        description: description || null,
        from_account_id: draft.from,
        splits: lines.map(({ pending: _pending, ...line }) => line),
      },
    };
  }
  if (draft.category !== null && !isUuid(draft.category))
    return fail("Esa categoría no existe.");
  return {
    ok: true,
    payload: {
      type: draft.type,
      amount: total,
      description: description || null,
      category_id: draft.category,
      splits: lines.map(({ pending, ...line }) => ({
        ...line,
        state: pending ? "Pending" : "Completed",
      })),
    },
  };
}

/* Lee el borrador enviado por el formulario; cualquier cosa rara es un borrador no válido. */
export function parseDraft(raw: string): MovementDraft | null {
  try {
    const value = JSON.parse(raw) as Partial<MovementDraft>;
    if (
      !["expense", "income", "transfer"].includes(value.type as string) ||
      typeof value.total !== "string" ||
      typeof value.description !== "string" ||
      typeof value.from !== "string" ||
      !Array.isArray(value.lines) ||
      !(value.category === null || typeof value.category === "string")
    )
      return null;
    const lines = value.lines.map((line: Partial<MovementLine>) =>
      typeof line?.account === "string" &&
      typeof line.amount === "string" &&
      typeof line.budget === "string" &&
      typeof line.pending === "boolean"
        ? { account: line.account, amount: line.amount, budget: line.budget, pending: line.pending }
        : null,
    );
    if (lines.some((line) => line === null)) return null;
    return {
      type: value.type as MovementType,
      total: value.total,
      description: value.description,
      from: value.from,
      lines: lines as MovementLine[],
      category: value.category ?? null,
    };
  } catch {
    return null;
  }
}
