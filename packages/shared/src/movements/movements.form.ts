import { parseAmountInput } from "../accounts/accounts.form.js";
import type { UpdatedAccount } from "../accounts/accounts.schema.js";
import type { BudgetDto } from "../budgets/budgets.schema.js";
import { isUuid } from "../commands.js";
import { madridDay } from "../dates.js";
import type { SourceDto } from "../ledger/ledger.schema.js";
import { cents, decimal, formatMoney, signedMoney, type OutcomeCell } from "../money.js";
import type { TransactionDetail } from "../transactions/transactions.schema.js";

/* Formulario para crear y editar movimientos. Las mismas reglas deciden si el botón de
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
  /** Día en Madrid, `YYYY-MM-DD`. */
  date: string;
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
      date: string;
      amount: string;
      description: string | null;
      category_id: string | null;
      splits: { account_id: string; amount: string; state: "Pending" | "Completed"; budget_id: string | null }[];
    }
  | {
      type: "transfer";
      date: string;
      amount: string;
      description: string | null;
      from_account_id: string;
      splits: { account_id: string; amount: string; budget_id: string | null }[];
    };

const isDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
const unsigned = (value: string) => value.replace(/^-/, "");
const inputMoney = (value: string) => formatMoney(unsigned(value)).replace(" €", "");

export const movementTypes: readonly { value: MovementType; label: string }[] = [
  { value: "expense", label: "Gasto" },
  { value: "income", label: "Ingreso" },
  { value: "transfer", label: "Transferencia" },
];
/** Título de las líneas y opción de no contar para nada, según el tipo. */
export const lineCopy: Record<MovementType, { title: string; noBudget: string }> = {
  expense: { title: "De qué cuentas sale", noBudget: "Ningún presupuesto" },
  income: { title: "En qué cuentas entra", noBudget: "Ningún objetivo" },
  transfer: { title: "A qué cuentas llega", noBudget: "Ningún objetivo" },
};

type Accounts = readonly { id: string }[];
type Budgets = readonly BudgetDto[];

/* Lo que entra solo puede contar para un objetivo; un límite de gasto es para gastos. */
export const budgetsFor = (type: MovementType, budgets: Budgets) =>
  budgets.filter((budget) => type === "expense" || budget.direction === "saving");
/** Las cuentas que puede llevar cada línea: una transferencia no vuelve a su origen. */
export const lineAccounts = <T extends { id: string }>(draft: MovementDraft, accounts: readonly T[]) =>
  draft.type === "transfer" ? accounts.filter((account) => account.id !== draft.from) : accounts;

/* Un borrador vacío, con la primera cuenta y hoy. */
export function newDraft(
  accounts: Accounts,
  initial: { type?: MovementType; budget?: string } = {},
): MovementDraft {
  const first = accounts[0]?.id ?? "";
  return {
    type: initial.type ?? "expense",
    date: madridDay(new Date()),
    total: "",
    description: "",
    from: first,
    lines: [{ account: first, amount: "", budget: initial.budget ?? "", pending: false }],
    category: null,
  };
}

/* Ninguna línea de una transferencia se queda en la cuenta de la que sale. */
function awayFrom(draft: MovementDraft, accounts: Accounts): MovementDraft {
  const other = lineAccounts(draft, accounts)[0]?.id ?? "";
  if (draft.type !== "transfer") return draft;
  return {
    ...draft,
    lines: draft.lines.map((line) => (line.account === draft.from ? { ...line, account: other } : line)),
  };
}
export const changeFrom = (draft: MovementDraft, from: string, accounts: Accounts) =>
  awayFrom({ ...draft, from }, accounts);

/* Al cambiar de tipo se suelta lo que el nuevo no admite: categoría, presupuestos y pendientes. */
export function changeType(
  draft: MovementDraft,
  type: MovementType,
  accounts: Accounts,
  budgets: Budgets,
): MovementDraft {
  const allowed = budgetsFor(type, budgets);
  return awayFrom(
    {
      ...draft,
      type,
      category: null,
      lines: draft.lines.map((line) => ({
        ...line,
        budget: allowed.some((budget) => budget.id === line.budget) ? line.budget : "",
        pending: type === "transfer" ? false : line.pending,
      })),
    },
    accounts,
  );
}

export const canAddLine = (draft: MovementDraft, accounts: Accounts) =>
  draft.type !== "transfer" || draft.lines.length < lineAccounts(draft, accounts).length;
/* Otra línea, en una cuenta que aún no esté si queda alguna. */
export function addLine(draft: MovementDraft, accounts: Accounts): MovementDraft {
  const usable = lineAccounts(draft, accounts);
  const free = usable.find((account) => !draft.lines.some((line) => line.account === account.id));
  const account = (free ?? usable[0])?.id ?? "";
  return { ...draft, lines: [...draft.lines, { account, amount: "", budget: "", pending: false }] };
}

/* El formulario relleno con un movimiento que ya existe. */
export function draftFrom(movement: TransactionDetail): MovementDraft {
  return {
    type: movement.type,
    date: madridDay(new Date(movement.created_at)),
    total: inputMoney(movement.amount),
    description: movement.description ?? "",
    from: movement.from_account?.id ?? "",
    lines: movement.splits.map((line) => ({
      account: line.account.id,
      amount: inputMoney(line.amount),
      budget: line.budget?.id ?? "",
      pending: line.state === "Pending",
    })),
    category: movement.category_id,
  };
}

/* Lo que cambia el saldo de cada cuenta: solo cuentan las líneas completadas. */
function accountEffects(
  type: MovementType,
  from: string,
  lines: readonly { account: string; amount: bigint; pending: boolean }[],
) {
  const effects = new Map<string, bigint>();
  const add = (id: string, amount: bigint) => effects.set(id, (effects.get(id) ?? 0n) + amount);
  for (const line of lines) {
    const amount = line.pending ? 0n : line.amount;
    add(line.account, type === "expense" ? -amount : amount);
    if (type === "transfer" && from) add(from, -amount);
  }
  return effects;
}

/* Saldo de las cuentas que toca la edición, ahora y al guardar; nada si el borrador no es válido. */
export function editedBalances(
  movement: TransactionDetail,
  draft: MovementDraft,
  accounts: readonly UpdatedAccount[],
) {
  if (!movementPayload(draft).ok) return [];
  const before = accountEffects(
    movement.type,
    movement.from_account?.id ?? "",
    movement.splits.map((line) => ({
      account: line.account.id,
      amount: cents(unsigned(line.amount)),
      pending: line.state === "Pending",
    })),
  );
  const amounts = lineAmounts(draft);
  const after = accountEffects(
    draft.type,
    draft.from,
    draft.lines.map((line, index) => ({ ...line, amount: amounts[index]! })),
  );
  return accounts
    .filter((account) => before.has(account.id) || after.has(account.id))
    .map((account) => {
      const change = (after.get(account.id) ?? 0n) - (before.get(account.id) ?? 0n);
      return { account, change, balance: decimal(cents(account.balance) + change) };
    });
}

/* Editar el pago de una deuda: sus intereses no cambian y no puede pagar más de lo que queda.
   `left` es lo que quedará por pagar, o nada si la deuda no tiene fin. */
export function editedDebt(
  movement: TransactionDetail,
  debt: SourceDto,
  draft: MovementDraft,
): { ok: true; left: string | null } | { ok: false; message: string } {
  const total = parseAmountInput(draft.total);
  if (!total) return { ok: true, left: null };
  const old = cents(unsigned(movement.amount));
  const extra = cents(total) - old;
  const interest = movement.interest_amount ?? "0";
  if (cents(total) < cents(interest))
    return {
      ok: false,
      message: `El pago tiene que cubrir al menos sus intereses, ${formatMoney(interest)}.`,
    };
  if (debt.remaining_amount === null) return { ok: true, left: null };
  // Con tipo de interés cuenta todo lo registrado; sin él, solo lo ya pagado.
  const byRate = debt.interest_rate !== null && debt.payment_type === "installments";
  const room = cents((byRate ? debt.remaining_amount : debt.payoff_amount) ?? "0");
  if (extra > 0n && extra > room)
    return {
      ok: false,
      message: `Es más de lo que debes. Como mucho, ${formatMoney(decimal(old + room))}.`,
    };
  const amounts = lineAmounts(draft);
  const paid =
    draft.lines.reduce((sum, line, index) => sum + (line.pending ? 0n : (amounts[index] ?? 0n)), 0n) -
    movement.splits.reduce(
      (sum, line) => sum + (line.state === "Pending" ? 0n : cents(unsigned(line.amount))),
      0n,
    );
  return { ok: true, left: decimal(cents(debt.remaining_amount) - (byRate ? extra : paid)) };
}

/* Qué falta para poder guardar, o nada. */
export function draftProblem(draft: MovementDraft, movement?: TransactionDetail, debt?: SourceDto | null) {
  const result = movementPayload(draft);
  if (!result.ok) return result.message;
  const payment = movement && debt ? editedDebt(movement, debt, draft) : null;
  return payment && !payment.ok ? payment.message : null;
}

/* Cómo quedarán las cuentas y la deuda al guardar una edición. */
export function draftOutcome(
  draft: MovementDraft,
  accounts: readonly UpdatedAccount[],
  movement: TransactionDetail,
  debt?: SourceDto | null,
): OutcomeCell[] {
  const cells: OutcomeCell[] = editedBalances(movement, draft, accounts).map(
    ({ account, change, balance }) => ({
      label: `${account.name} quedará en`,
      value: formatMoney(balance),
      note: change ? `${signedMoney(change)} respecto a ahora` : "Sin cambios",
      alert: balance.startsWith("-"),
    }),
  );
  const payment = debt ? editedDebt(movement, debt, draft) : null;
  if (cells.length && debt && payment?.ok && payment.left)
    cells.push({
      label: `Quedará por pagar de ${debt.name}`,
      value: formatMoney(payment.left),
      note: movement.interest_amount
        ? `Los intereses de este pago, ${formatMoney(movement.interest_amount)}, no cambian`
        : undefined,
    });
  return cells;
}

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
  if (!isDate(draft.date) || draft.date < "1970-01-01") return fail("Elige la fecha del movimiento.");
  if (draft.date > madridDay(new Date()))
    return fail("La fecha no puede ser futura. Si aún no ha pasado, marca la línea como pendiente.");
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
        date: draft.date,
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
      date: draft.date,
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
      typeof value.date !== "string" ||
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
      date: value.date,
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
