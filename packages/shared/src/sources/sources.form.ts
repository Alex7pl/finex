import { monthlyInterest } from "../ledger/debt-schedule.js";
import type { SourceDto, SourceKind, SourceWrite } from "../ledger/ledger.schema.js";
import { parseAmountInput } from "../accounts/accounts.form.js";
import { isUuid, text, type Fields } from "../commands.js";
import { cents, formatMoney } from "../money.js";
import { inputAmount, type DebtDraft } from "./sources.metrics.js";

type Common = "name" | "amount" | "account_id" | "category_id";
/** Lo que se envía al crear o cambiar; `is_active` no se toca desde el formulario.
    Un ingreso solo lleva lo común: la API rechaza los campos de deuda en él. */
export type SourceBody = Pick<SourceWrite, Common> & Partial<Omit<SourceWrite, Common | "is_active">>;
type Parsed<T> = ({ ok: true } & T) | { ok: false; message: string };

/** "6,5" → "6.5"; hasta 100 con dos decimales. */
export function parseRate(raw: string) {
  const value = raw.replace(/[\s%]/g, "").replace(",", ".");
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(value)) return null;
  const rate = Number(value);
  return rate > 0 && rate <= 100 ? value : null;
}

/* Los campos del formulario como se escriben, vacíos o con lo que ya tiene. */
export function sourceFields(item?: SourceDto) {
  const money = (value: string | null | undefined) => (value ? inputAmount(Number(cents(value))) : "");
  return {
    name: item?.name ?? "",
    mode: item && item.capital === null ? "open" : item?.payment_type === "maturity" ? "end" : "quotas",
    amount: money(item?.amount),
    capital: money(item?.capital),
    interest_mode: !item || item.interest_rate ? "rate" : item.interests ? "amount" : "none",
    rate: item?.interest_rate ? Number(item.interest_rate).toLocaleString("es-ES") : "",
    interests: money(item?.interests),
    time_limit: item?.time_limit?.slice(0, 10) ?? "",
    category_id: item?.category_id ?? "",
  };
}

/** Lo que explica el formulario según cómo se paguen los intereses. */
export const interestHelp = (interestMode: string, atMaturity: boolean) =>
  interestMode === "none"
    ? "Devuelves exactamente lo que te prestaron."
    : interestMode === "amount"
      ? "El importe es lo que pagarás de más en total, no el porcentaje."
      : atMaturity
        ? "El interés se suma cada año sobre lo que ya debes (compuesto, prorrateado por meses) y se paga todo junto al final."
        : "Con el tipo, FineX calcula cuánto de cada cuota es interés y cuánto baja el capital. Cambiarlo solo afecta a los pagos futuros.";

/* Lee el formulario de alta y de edición. `draft` es la deuda en céntimos, para la
   vista previa; la API vuelve a validar lo mismo. */
export function parseSourceForm(
  kind: SourceKind,
  form: Fields,
  month: string,
): Parsed<{ body: SourceBody; draft: DebtDraft | null }> {
  const fail = (message: string) => ({ ok: false as const, message });
  const name = text(form, "name");
  if (!name || name.length > 100)
    return fail("Ponle un nombre de hasta 100 caracteres para reconocerlo.");
  const mode = kind === "income" ? "open" : text(form, "mode");
  const atMaturity = mode === "end";
  const amount = atMaturity ? null : parseAmountInput(text(form, "amount"));
  if (!atMaturity && !amount)
    return fail("Escribe un importe mayor que cero, por ejemplo 250,00.");
  const account_id = text(form, "account_id");
  if (!isUuid(account_id)) return fail("Elige una cuenta.");
  const category = text(form, "category_id");
  if (category && !isUuid(category)) return fail("Esa categoría no existe.");
  const common = { name, amount, account_id, category_id: category || null };
  if (kind === "income") return { ok: true, draft: null, body: common };
  if (mode === "open")
    return {
      ok: true,
      draft: null,
      body: {
        ...common, capital: null, interests: null, time_limit: null,
        payment_type: "installments", interest_rate: null,
      },
    };
  if (mode !== "quotas" && !atMaturity) return fail("Elige cómo se paga.");

  const capital = parseAmountInput(text(form, "capital"));
  if (!capital) return fail("Indica el capital que debes.");
  const interestMode = text(form, "interest_mode");
  const rate = interestMode === "rate" ? parseRate(text(form, "rate")) : null;
  if (interestMode === "rate" && !rate)
    return fail("Escribe el tipo de interés anual, por ejemplo 6,5.");
  const known = text(form, "interests");
  const zero = /^0*([.,]0{1,2})?$/.test(known);
  const interests = interestMode === "amount" && !zero ? parseAmountInput(known) : null;
  if (interestMode === "amount" && !zero && !interests)
    return fail("Escribe cuánto pagarás de intereses en total.");
  const date = text(form, "time_limit");
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail("Esa fecha no es válida.");
  const limit = date ? date.slice(0, 7) : null;
  if (atMaturity && (!limit || limit <= month))
    return fail("Indica cuándo vence: tiene que ser una fecha futura.");
  const firstInterest = monthlyInterest(Number(cents(capital)), rate ? Number(rate) : null);
  if (!atMaturity && amount && Number(cents(amount)) <= firstInterest)
    return fail(
      `Con esa cuota no cubres ni los intereses del primer mes (${formatMoney((firstInterest / 100).toFixed(2))}). Súbela.`,
    );
  return {
    ok: true,
    draft: {
      atMaturity,
      capital: Number(cents(capital)),
      rate: rate ? Number(rate) : null,
      interests: interests ? Number(cents(interests)) : 0,
      quota: amount ? Number(cents(amount)) : 0,
      limit,
    },
    body: {
      ...common,
      capital,
      interests,
      // Mediodía UTC: el mismo día en Madrid todo el año.
      time_limit: date ? `${date}T12:00:00.000Z` : null,
      payment_type: atMaturity ? "maturity" : "installments",
      interest_rate: rate,
    },
  };
}

export interface AccrueBody {
  amount: string;
  description?: string;
  splits: [{ account_id: string; amount: string; state: "Pending" | "Completed" }];
}

export function parseAccrueForm(form: Fields): Parsed<{ body: AccrueBody }> {
  const amount = parseAmountInput(text(form, "amount"));
  if (!amount)
    return { ok: false, message: "Escribe un importe mayor que cero, por ejemplo 250,00." };
  const account_id = text(form, "account_id");
  if (!isUuid(account_id)) return { ok: false, message: "Elige una cuenta." };
  const description = text(form, "description").slice(0, 1000);
  return {
    ok: true,
    body: {
      amount,
      ...(description ? { description } : {}),
      splits: [
        { account_id, amount, state: text(form, "state") === "Pending" ? "Pending" : "Completed" },
      ],
    },
  };
}
