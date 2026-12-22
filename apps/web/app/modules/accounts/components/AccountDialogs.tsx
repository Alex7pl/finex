import { ArrowsDownUpIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { useFetcher } from "react-router";
import type { UpdatedAccount } from "@finex/shared/accounts/accounts.schema.js";
import { notify } from "@/libs/notifications.js";
import { DashboardDialog } from "../../dashboard/components/DashboardDialog.js";
import { cents, decimal, formatMoney } from "../../dashboard/dashboard-money.js";
import { parseAmountInput } from "../accounts.form.js";
import type { AccountsActionData } from "../accounts.types.js";
import { AccountMark } from "./AccountMark.js";
import { ColorField } from "./ColorField.js";

/* Cada diálogo envía a la acción de /accounts; al terminar bien, avisa y se cierra.
   La ruta revalida su loader sola, así que saldos y listas llegan actualizados. */
function useAccountsFetcher(onDone: () => void) {
  const fetcher = useFetcher<AccountsActionData>();
  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) {
      notify.success(fetcher.data.message);
      onDone();
    }
  }, [fetcher.state, fetcher.data, onDone]);
  const error =
    fetcher.state === "idle" && fetcher.data && !fetcher.data.ok
      ? fetcher.data.message
      : null;
  return { fetcher, pending: fetcher.state !== "idle", error };
}

export function FormError({ message }: { message: string | null }) {
  return message ? (
    <p role="alert" className="text-sm text-danger">
      {message}
    </p>
  ) : null;
}

export function Actions({
  onCancel,
  pending,
  label,
  pendingLabel,
  danger = false,
  disabled = false,
}: {
  onCancel: () => void;
  pending: boolean;
  label: string;
  pendingLabel: string;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <div className="mt-2 flex flex-wrap justify-end gap-2">
      <button
        type="button"
        onClick={onCancel}
        className="action-secondary min-h-11 rounded-control px-4 text-sm font-medium"
      >
        Cancelar
      </button>
      <button
        type="submit"
        disabled={pending || disabled}
        className={`${danger ? "bg-danger text-ivory hover:bg-terracotta" : "action-primary"} min-h-11 rounded-control px-5 text-sm font-semibold transition-colors duration-500 disabled:opacity-50`}
      >
        {pending ? pendingLabel : label}
      </button>
    </div>
  );
}

/* Dos o más cifras lado a lado: cómo está algo y cómo quedará al guardar. */
export function Outcome({
  cells,
}: {
  cells: readonly { label: string; value: string; note?: string; alert?: boolean }[];
}) {
  return (
    <dl
      aria-live="polite"
      className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] gap-px border border-[#dcc9a4] bg-[#dcc9a4]"
    >
      {cells.map((cell) => (
        <div key={cell.label} className="flex flex-col gap-1 bg-parchment px-4 py-3.5">
          <dt className="text-xs text-secondary-foreground">{cell.label}</dt>
          <dd
            className={`font-serif text-2xl font-medium tabular-nums ${cell.alert ? "text-danger" : ""}`}
          >
            {cell.value}
          </dd>
          {cell.note ? (
            <dd className="text-xs text-secondary-foreground">{cell.note}</dd>
          ) : null}
        </div>
      ))}
    </dl>
  );
}

export function AccountFormDialog({
  account,
  onClose,
}: {
  /** La que se cambia; sin ella, se crea una. */
  account?: UpdatedAccount;
  onClose: () => void;
}) {
  const { fetcher, pending, error } = useAccountsFetcher(onClose);
  return (
    <DashboardDialog title={account ? "Editar cuenta" : "Nueva cuenta"} onClose={onClose}>
      <fetcher.Form method="post" action="/accounts" className="flex flex-col gap-5">
        <input
          type="hidden"
          name="intent"
          value={account ? "update-account" : "create-account"}
        />
        {account ? <input type="hidden" name="account_id" value={account.id} /> : null}
        <label className="flex flex-col gap-2 text-sm font-medium">
          Nombre
          <input
            name="name"
            required
            maxLength={60}
            autoComplete="off"
            defaultValue={account?.name}
            placeholder="Por ejemplo, Cuenta de viajes"
            className="field px-3 font-normal"
          />
        </label>
        <ColorField current={account?.color} />
        {account ? (
          <p className="text-[13px] text-ink-muted">
            El saldo no se edita aquí: sale de tus movimientos.
          </p>
        ) : null}
        <FormError message={error} />
        <Actions
          onCancel={onClose}
          pending={pending}
          label={account ? "Guardar cambios" : "Crear cuenta"}
          pendingLabel={account ? "Guardando…" : "Creando…"}
        />
      </fetcher.Form>
    </DashboardDialog>
  );
}

const quickAmounts = ["50.00", "100.00", "250.00"];

export function TransferDialog({
  accounts,
  initialFromId,
  onClose,
}: {
  accounts: readonly UpdatedAccount[];
  initialFromId: string;
  onClose: () => void;
}) {
  const { fetcher, pending, error } = useAccountsFetcher(onClose);
  const [fromId, setFromId] = useState(initialFromId);
  const [toId, setToId] = useState(
    () => accounts.find((account) => account.id !== initialFromId)?.id ?? "",
  );
  const [amount, setAmount] = useState("");
  const from = accounts.find((account) => account.id === fromId);
  const to = accounts.find((account) => account.id === toId);
  const parsed = parseAmountInput(amount);
  const moved = parsed && fromId !== toId ? cents(parsed) : 0n;
  const fromAfter = from ? cents(from.balance) - moved : 0n;
  const localError =
    fromId === toId
      ? "El origen y el destino tienen que ser cuentas distintas."
      : from && moved > cents(from.balance)
        ? `No hay saldo suficiente en ${from.name}.`
        : null;
  const available = from ? cents(from.balance) : 0n;

  return (
    <DashboardDialog title="Transferir entre cuentas" onClose={onClose}>
      <fetcher.Form method="post" action="/accounts" className="flex flex-col gap-5">
        <input type="hidden" name="intent" value="transfer" />
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-2">
          <label className="flex flex-col gap-2 text-sm font-medium">
            Desde
            <select
              name="from_account_id"
              value={fromId}
              onChange={(event) => setFromId(event.target.value)}
              className="field px-3 font-normal"
            >
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name} · {formatMoney(account.balance)}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => {
              setFromId(toId);
              setToId(fromId);
            }}
            aria-label="Intercambiar origen y destino"
            className="grid size-11 place-items-center rounded-control text-gold-ink transition-colors duration-500 hover:bg-[#eae2d2] focus-visible:outline-2 focus-visible:outline-gold-deep"
          >
            <ArrowsDownUpIcon size={18} className="rotate-90" aria-hidden="true" />
          </button>
          <label className="flex flex-col gap-2 text-sm font-medium">
            Hacia
            <select
              name="to_account_id"
              value={toId}
              onChange={(event) => setToId(event.target.value)}
              className="field px-3 font-normal"
            >
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name} · {formatMoney(account.balance)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="flex flex-col gap-2 text-sm font-medium">
          Importe
          <input
            name="amount"
            required
            inputMode="decimal"
            autoComplete="off"
            placeholder="0,00 €"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            className="field min-h-16 px-3 font-serif text-[34px] font-normal tabular-nums"
          />
        </label>
        {available > 0n ? (
          <div className="-mt-2 flex flex-wrap gap-1.5">
            {quickAmounts
              .filter((value) => cents(value) < available)
              .map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setAmount(formatMoney(value))}
                  className="action-secondary min-h-9 rounded-control px-3 text-[13px] tabular-nums"
                >
                  {formatMoney(value)}
                </button>
              ))}
            <button
              type="button"
              onClick={() => setAmount(formatMoney(decimal(available)))}
              className="action-secondary min-h-9 rounded-control px-3 text-[13px] tabular-nums"
            >
              Todo · {formatMoney(decimal(available))}
            </button>
          </div>
        ) : null}
        <label className="flex flex-col gap-2 text-sm font-medium">
          <span>
            Concepto <span className="font-normal text-ink-muted">Opcional</span>
          </span>
          <input
            name="description"
            maxLength={200}
            autoComplete="off"
            placeholder="Por ejemplo, ahorro de noviembre"
            className="field px-3 font-normal"
          />
        </label>
        {from && to && fromId !== toId ? (
          <dl className="grid grid-cols-2 gap-px border border-[#dcc9a4] bg-[#dcc9a4]">
            <div className="flex flex-col gap-1 bg-parchment px-4 py-3.5">
              <dt className="text-xs text-secondary-foreground">
                {from.name} quedará en
              </dt>
              <dd
                className={`font-serif text-2xl font-medium tabular-nums ${fromAfter < 0n ? "text-danger" : ""}`}
              >
                {formatMoney(decimal(fromAfter))}
              </dd>
            </div>
            <div className="flex flex-col gap-1 bg-parchment px-4 py-3.5">
              <dt className="text-xs text-secondary-foreground">
                {to.name} quedará en
              </dt>
              <dd className="font-serif text-2xl font-medium tabular-nums">
                {formatMoney(decimal(cents(to.balance) + moved))}
              </dd>
            </div>
          </dl>
        ) : null}
        <FormError message={localError ?? error} />
        <Actions
          onCancel={onClose}
          pending={pending}
          disabled={localError !== null}
          label="Transferir"
          pendingLabel="Transfiriendo…"
        />
      </fetcher.Form>
    </DashboardDialog>
  );
}

export function DeleteAccountDialog({
  account,
  onClose,
}: {
  account: UpdatedAccount;
  onClose: () => void;
}) {
  const { fetcher, pending, error } = useAccountsFetcher(onClose);
  // Una cuenta con saldo ya tiene movimientos, y la API no borra cuentas con historial.
  const hasMoney = cents(account.balance) !== 0n;
  return (
    <DashboardDialog title={`¿Eliminar ${account.name}?`} onClose={onClose}>
      <fetcher.Form method="post" action="/accounts" className="flex flex-col gap-5">
        <input type="hidden" name="intent" value="delete-account" />
        <input type="hidden" name="account_id" value={account.id} />
        <input type="hidden" name="account_name" value={account.name} />
        <p className="flex items-center gap-3 text-sm">
          <AccountMark color={account.color} />
          <span className="flex-1 font-medium">{account.name}</span>
          <strong className="tabular-nums">{formatMoney(account.balance)}</strong>
        </p>
        {hasMoney ? (
          <p className="border border-[#dcc9a4] bg-parchment p-4 text-sm leading-relaxed text-secondary-foreground">
            Esta cuenta tiene saldo y movimientos, así que no se puede eliminar.
            Solo se pueden eliminar cuentas sin movimientos ni deudas, ingresos u
            objetivos asociados.
          </p>
        ) : (
          <p className="text-sm leading-relaxed text-ink-soft">
            La cuenta dejará de aparecer en FineX. No se puede deshacer. Si
            tiene movimientos u otros elementos asociados, no se eliminará.
          </p>
        )}
        <FormError message={error} />
        {hasMoney ? (
          <div className="mt-2 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="action-secondary min-h-11 rounded-control px-4 text-sm font-medium"
            >
              Entendido
            </button>
          </div>
        ) : (
          <Actions
            onCancel={onClose}
            pending={pending}
            danger
            label="Eliminar cuenta"
            pendingLabel="Eliminando…"
          />
        )}
      </fetcher.Form>
    </DashboardDialog>
  );
}
