import { useEffect, useState } from "react";
import { useFetcher } from "react-router";
import type { UpdatedAccount } from "@finex/shared/accounts/accounts.schema.js";
import type { CategoryDto } from "@finex/shared/categories/categories.schema.js";
import type { SourceDto } from "@finex/shared/ledger/ledger.schema.js";
import { notify } from "@/libs/notifications.js";
import { parseAmountInput } from "../../accounts/accounts.form.js";
import { Actions, FormError } from "../../accounts/components/AccountDialogs.js";
import { DashboardDialog } from "../../dashboard/components/DashboardDialog.js";
import { cents } from "../../dashboard/dashboard-money.js";
import { interestModes, paymentModes, sourcesCopy } from "../sources.copy.js";
import { parseSourceForm } from "../sources.form.js";
import {
  accrueHint,
  inputAmount,
  planPreview,
  sourceCard,
  usualPayment,
} from "../sources.metrics.js";
import type { SourceKind } from "../sources.types.js";

/* Envía a una acción y, al terminar bien, avisa. Sirve también para la de
   Movimientos (marcar un pendiente): las dos responden `{ ok, message }`. */
export function useSourceFetcher(onDone?: (id?: string) => void) {
  const fetcher = useFetcher<{ ok: boolean; message: string; id?: string }>();
  useEffect(() => {
    if (fetcher.state !== "idle" || !fetcher.data) return;
    if (fetcher.data.ok) {
      notify.success(fetcher.data.message);
      onDone?.(fetcher.data.id);
    } else if (!onDone) notify.error(fetcher.data.message);
  }, [fetcher.state, fetcher.data, onDone]);
  const error =
    fetcher.state === "idle" && fetcher.data && !fetcher.data.ok ? fetcher.data.message : null;
  return { fetcher, pending: fetcher.state !== "idle", error };
}

const label = "flex flex-col gap-2 text-sm font-medium";
const chip =
  "flex min-h-11 items-center rounded-control border border-stone-strong px-3.5 text-[13px] transition-colors duration-500 peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-gold-deep";

function Choice({
  legend,
  name,
  options,
  value,
}: {
  legend: string;
  name: string;
  options: readonly { value: string; label: string }[];
  value: string;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={option.value} className="cursor-pointer">
            <input
              type="radio"
              name={name}
              value={option.value}
              defaultChecked={option.value === value}
              className="peer sr-only"
            />
            <span className={chip}>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function AccountSelect({
  text,
  accounts,
  value,
}: {
  text: string;
  accounts: readonly UpdatedAccount[];
  value?: string;
}) {
  return (
    <label className={label}>
      {text}
      <select name="account_id" required defaultValue={value} className="field px-3 font-normal">
        {accounts.map((account) => (
          <option key={account.id} value={account.id}>
            {account.name}
          </option>
        ))}
      </select>
    </label>
  );
}

export function SourceFormDialog({
  kind,
  item,
  accounts,
  categories,
  month,
  onClose,
  onSaved,
}: {
  kind: SourceKind;
  /** El que se cambia; sin él, se crea uno. */
  item?: SourceDto;
  accounts: readonly UpdatedAccount[];
  categories: readonly CategoryDto[];
  month: string;
  onClose: () => void;
  /** Recibe el id del guardado, para dejarlo elegido. */
  onSaved: (id?: string) => void;
}) {
  const copy = sourcesCopy[kind];
  const { fetcher, pending, error } = useSourceFetcher(onSaved);
  const [mode, setMode] = useState(
    !item || item.capital !== null
      ? item?.payment_type === "maturity"
        ? "end"
        : "quotas"
      : "open",
  );
  const [interestMode, setInterestMode] = useState(
    item?.interest_rate ? "rate" : item?.interests ? "amount" : item ? "none" : "rate",
  );
  const [preview, setPreview] = useState<{ text: string; late: boolean } | null>(null);
  const money = (value: string | null | undefined) =>
    value ? inputAmount(Number(cents(value))) : "";
  const atMaturity = kind === "debt" && mode === "end";
  const withTotal = kind === "debt" && mode !== "open";
  const usable = categories.filter(
    (category) => category.kind === (kind === "income" ? "income" : "expense"),
  );

  return (
    <DashboardDialog title={item ? `${copy.edit} ${item.name}` : copy.create} onClose={onClose}>
      <fetcher.Form
        method="post"
        action={copy.path}
        className="flex flex-col gap-5"
        onChange={(event) => {
          const form = new FormData(event.currentTarget);
          setMode(String(form.get("mode") ?? "open"));
          setInterestMode(String(form.get("interest_mode") ?? "none"));
          // The same reading the server does: what is not valid yet shows no preview.
          const parsed = parseSourceForm(kind, form, month);
          setPreview(parsed.ok && parsed.draft ? planPreview(parsed.draft, month, item) : null);
        }}
      >
        <input type="hidden" name="intent" value="save-source" />
        {item ? <input type="hidden" name="source_id" value={item.id} /> : null}
        <label className={label}>
          Nombre
          <input
            name="name"
            required
            maxLength={100}
            autoComplete="off"
            defaultValue={item?.name}
            placeholder={copy.namePlaceholder}
            className="field px-3 font-normal"
          />
        </label>
        {kind === "debt" ? (
          <Choice legend="Cómo se paga" name="mode" options={paymentModes} value={mode} />
        ) : null}
        {atMaturity ? null : (
          <label className={label}>
            {copy.amountLabel}
            <input
              name="amount"
              required
              inputMode="decimal"
              autoComplete="off"
              defaultValue={money(item?.amount)}
              placeholder="0,00"
              className="field min-h-14 px-3 font-serif text-[28px] font-normal tabular-nums"
            />
          </label>
        )}
        {withTotal ? (
          <>
            <label className={label}>
              Capital que debes
              <input
                name="capital"
                required
                inputMode="decimal"
                autoComplete="off"
                defaultValue={money(item?.capital)}
                placeholder="0,00"
                className="field px-3 font-normal tabular-nums"
              />
              {item && item.transaction_count > 0 ? (
                <span className="text-xs font-normal text-ink-muted">
                  Es lo que debías al apuntarla: cambiarlo no recalcula los pagos ya hechos.
                </span>
              ) : null}
            </label>
            <Choice
              legend="Intereses"
              name="interest_mode"
              options={interestModes}
              value={interestMode}
            />
            {interestMode === "rate" ? (
              <label className={label}>
                Tipo de interés anual (%)
                <input
                  name="rate"
                  required
                  inputMode="decimal"
                  autoComplete="off"
                  defaultValue={item?.interest_rate ? Number(item.interest_rate).toLocaleString("es-ES") : ""}
                  placeholder="6,5"
                  className="field px-3 font-normal tabular-nums"
                />
              </label>
            ) : interestMode === "amount" ? (
              <label className={label}>
                Intereses en total (€)
                <input
                  name="interests"
                  inputMode="decimal"
                  autoComplete="off"
                  defaultValue={money(item?.interests)}
                  placeholder="0,00"
                  className="field px-3 font-normal tabular-nums"
                />
              </label>
            ) : null}
            <p className="-mt-2 text-xs text-ink-muted">
              {interestMode === "none"
                ? "Devuelves exactamente lo que te prestaron."
                : interestMode === "amount"
                  ? "El importe es lo que pagarás de más en total, no el porcentaje."
                  : atMaturity
                    ? "El interés se suma cada año sobre lo que ya debes (compuesto, prorrateado por meses) y se paga todo junto al final."
                    : "Con el tipo, FineX calcula cuánto de cada cuota es interés y cuánto baja el capital. Cambiarlo solo afecta a los pagos futuros."}
            </p>
            <label className={label}>
              {atMaturity ? "Vencimiento" : "Fecha límite (opcional)"}
              <input
                type="date"
                name="time_limit"
                required={atMaturity}
                defaultValue={item?.time_limit?.slice(0, 10)}
                className="field px-3 font-normal"
              />
            </label>
          </>
        ) : null}
        <AccountSelect text={copy.accountForm} accounts={accounts} value={item?.account_id} />
        <label className={label}>
          Categoría (opcional)
          <select
            name="category_id"
            defaultValue={item?.category_id ?? ""}
            className="field px-3 font-normal"
          >
            <option value="">Sin categoría</option>
            {usable.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        <p
          aria-live="polite"
          className={`min-h-5 text-sm ${preview?.late ? "text-terracotta-deep" : "text-ink-soft"}`}
        >
          {withTotal ? preview?.text : null}
        </p>
        <FormError message={error} />
        <Actions
          onCancel={onClose}
          pending={pending}
          label={item ? "Guardar cambios" : copy.submit}
          pendingLabel="Guardando…"
        />
      </fetcher.Form>
    </DashboardDialog>
  );
}

export function PaymentDialog({
  item,
  accounts,
  month,
  onClose,
}: {
  item: SourceDto;
  accounts: readonly UpdatedAccount[];
  month: string;
  onClose: () => void;
}) {
  const copy = sourcesCopy[item.kind];
  const card = sourceCard(item, month);
  const { fetcher, pending, error } = useSourceFetcher(onClose);
  const [amount, setAmount] = useState(inputAmount(usualPayment(item)));
  const parsed = parseAmountInput(amount);
  const hint = parsed ? accrueHint(item, Number(cents(parsed)), month) : null;
  return (
    <DashboardDialog
      title={`${card.atMaturity ? "Pagar" : copy.accrueTitle} ${item.name}`}
      onClose={onClose}
    >
      <fetcher.Form method="post" action={copy.path} className="flex flex-col gap-5">
        <input type="hidden" name="intent" value="accrue" />
        <input type="hidden" name="source_id" value={item.id} />
        <label className={label}>
          {copy.accrueLabel}
          <input
            name="amount"
            required
            inputMode="decimal"
            autoComplete="off"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            className="field min-h-14 px-3 font-serif text-[28px] font-normal tabular-nums"
          />
        </label>
        <Choice
          legend="Estado"
          name="state"
          options={[
            { value: "Completed", label: copy.settled },
            { value: "Pending", label: "Pendiente" },
          ]}
          value="Completed"
        />
        <AccountSelect text={copy.accountAccrue} accounts={accounts} value={item.account_id} />
        <label className={label}>
          Nota (opcional)
          <input name="description" maxLength={1000} autoComplete="off" className="field px-3 font-normal" />
        </label>
        <p
          aria-live="polite"
          className={`min-h-5 text-sm ${hint?.alert ? "text-terracotta-deep" : "text-ink-soft"}`}
        >
          {hint?.text}
        </p>
        <FormError message={error} />
        <Actions
          onCancel={onClose}
          pending={pending}
          disabled={hint?.alert}
          label={card.atMaturity ? "Pagar" : copy.accrue}
          pendingLabel="Registrando…"
        />
      </fetcher.Form>
    </DashboardDialog>
  );
}

export function DeleteSourceDialog({
  item,
  canPause,
  onClose,
}: {
  item: SourceDto;
  /** Activo y sin saldar: se ofrece pausarlo en vez de eliminarlo. */
  canPause: boolean;
  onClose: () => void;
}) {
  const copy = sourcesCopy[item.kind];
  const { fetcher, pending, error } = useSourceFetcher(onClose);
  return (
    <DashboardDialog title={copy.deleteTitle} onClose={onClose}>
      <fetcher.Form method="post" action={copy.path} className="flex flex-col gap-5">
        <input type="hidden" name="intent" value="delete-source" />
        <input type="hidden" name="source_id" value={item.id} />
        <input type="hidden" name="source_name" value={item.name} />
        <p className="text-sm leading-relaxed text-ink-soft">
          «{item.name}» dejará de aparecer aquí y en tu resumen. Sus{" "}
          {item.transaction_count} movimientos se conservan en Movimientos, solo pierden el
          vínculo.
          {canPause ? " Si lo que quieres es que deje de contar por un tiempo, basta con pausarlo." : ""}
        </p>
        {canPause ? (
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              fetcher.submit(
                { intent: "toggle-source", source_id: item.id, source_name: item.name, active: "false" },
                { method: "post", action: copy.path },
              )
            }
            className="action-secondary min-h-11 self-start rounded-control px-4 text-sm font-medium"
          >
            Pausar en su lugar
          </button>
        ) : null}
        <FormError message={error} />
        <Actions onCancel={onClose} pending={pending} label="Eliminar" pendingLabel="Eliminando…" danger />
      </fetcher.Form>
    </DashboardDialog>
  );
}
