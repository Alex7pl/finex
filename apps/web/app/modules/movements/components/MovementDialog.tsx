import { MinusIcon, PlusIcon } from "@phosphor-icons/react";
import { useCallback, useEffect, useState } from "react";
import { useFetcher } from "react-router";
import type { SourceDto } from "@finex/shared/ledger/ledger.schema.js";
import type { TransactionDetail } from "@finex/shared/transactions/transactions.schema.js";
import { SearchSelect } from "@/components/ui/SearchSelect.js";
import { notify } from "@/libs/notifications.js";
import { Outcome } from "../../accounts/components/AccountDialogs.js";
import { DashboardDialog } from "../../dashboard/components/DashboardDialog.js";
import { decimal, formatMoney } from "../../dashboard/dashboard-money.js";
import {
  draftFrom,
  editedBalances,
  editedDebt,
  lineAmounts,
  movementPayload,
  type MovementDraft,
  type MovementLine,
  type MovementType,
} from "../movements.form.js";
import { kindLabel, madridDay } from "../movements.format.js";
import type { MovementsActionData, MovementsData } from "../movements.types.js";
import { CategoryDialog } from "./CategoryDialog.js";

const types: { value: MovementType; label: string }[] = [
  { value: "expense", label: "Gasto" },
  { value: "income", label: "Ingreso" },
  { value: "transfer", label: "Transferencia" },
];
const fieldLabel = "flex min-w-0 flex-col gap-1.5 text-[13px] font-medium text-ink-soft";
const lineLabel = "flex min-w-0 flex-col gap-1 text-xs text-ink-muted";

export function MovementDialog({
  data,
  onClose,
  initial,
  movement,
  debt = null,
}: {
  data: Pick<MovementsData, "accounts" | "budgets" | "categories">;
  onClose: () => void;
  /** Tipo y presupuesto u objetivo con los que se abre; se pueden cambiar. */
  initial?: { type: MovementDraft["type"]; budget: string };
  /** El que se cambia; sin él, se crea uno. */
  movement?: TransactionDetail;
  /** La deuda que paga ese movimiento, si paga alguna. */
  debt?: SourceDto | null;
}) {
  const { accounts, budgets, categories } = data;
  const fetcher = useFetcher<MovementsActionData>();
  const categoryFetcher = useFetcher<MovementsActionData>();
  const first = accounts[0]?.id ?? "";
  const [draft, setDraft] = useState<MovementDraft>(() => (movement ? draftFrom(movement) : {
    type: initial?.type ?? "expense",
    date: madridDay(new Date()),
    total: "",
    description: "",
    from: first,
    lines: [
      { account: first, amount: "", budget: initial?.budget ?? "", pending: false },
    ],
    category: null,
  }));
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const closeCategory = useCallback(() => setEditingCategory(null), []);
  const update = (changes: Partial<MovementDraft>) =>
    setDraft((current) => ({ ...current, ...changes }));
  const updateLine = (index: number, changes: Partial<MovementLine>) =>
    setDraft((current) => ({
      ...current,
      lines: current.lines.map((line, i) => (i === index ? { ...line, ...changes } : line)),
    }));

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) {
      notify.success(fetcher.data.message);
      onClose();
    }
  }, [fetcher.state, fetcher.data, onClose]);
  // La categoría recién creada queda elegida en cuanto el servidor la devuelve.
  const created = categoryFetcher.data?.ok ? categoryFetcher.data.category : undefined;
  useEffect(() => {
    if (created) setDraft((current) => ({ ...current, category: created.id }));
  }, [created]);

  const isTransfer = draft.type === "transfer";
  // Lo que entra solo puede contar para un objetivo; un límite de gasto es para gastos.
  const budgetOptions = budgets.filter(
    (budget) => draft.type === "expense" || budget.direction === "saving",
  );
  const lineAccounts = isTransfer
    ? accounts.filter((account) => account.id !== draft.from)
    : accounts;
  const amounts = lineAmounts(draft);
  const result = movementPayload(draft);
  const balances = movement ? editedBalances(movement, draft, accounts) : [];
  const payment = movement && debt ? editedDebt(movement, debt, draft) : null;
  const problem = !result.ok ? result.message : payment && !payment.ok ? payment.message : null;
  const category = categories.find((item) => item.id === editingCategory);
  const serverError =
    fetcher.state === "idle" && fetcher.data && !fetcher.data.ok
      ? fetcher.data.message
      : categoryFetcher.state === "idle" && categoryFetcher.data && !categoryFetcher.data.ok
        ? categoryFetcher.data.message
        : null;
  const pending = fetcher.state !== "idle";

  const pickType = (type: MovementType) => {
    const allowed = budgets.filter(
      (budget) => type === "expense" || budget.direction === "saving",
    );
    const others = accounts.filter((account) => account.id !== draft.from);
    update({
      type,
      category: null,
      lines: draft.lines.map((line) => ({
        ...line,
        budget: allowed.some((budget) => budget.id === line.budget) ? line.budget : "",
        pending: type === "transfer" ? false : line.pending,
        account:
          type === "transfer" && line.account === draft.from
            ? (others[0]?.id ?? "")
            : line.account,
      })),
    });
  };
  const pickFrom = (from: string) => {
    const others = accounts.filter((account) => account.id !== from);
    update({
      from,
      lines: draft.lines.map((line) =>
        line.account === from ? { ...line, account: others[0]?.id ?? "" } : line,
      ),
    });
  };
  const addLine = () =>
    update({
      lines: [
        ...draft.lines,
        {
          account:
            lineAccounts.find(
              (account) => !draft.lines.some((line) => line.account === account.id),
            )?.id ??
            lineAccounts[0]?.id ??
            "",
          amount: "",
          budget: "",
          pending: false,
        },
      ],
    });

  return (
    <>
      <DashboardDialog
        title={movement ? `Editar ${kindLabel(movement.kind).toLowerCase()}` : "Nuevo movimiento"}
        onClose={onClose}
        wide
      >
        <fetcher.Form method="post" action="/movements" className="flex flex-col gap-[18px]">
          <input type="hidden" name="intent" value={movement ? "update-movement" : "create-movement"} />
          {movement ? <input type="hidden" name="movement_id" value={movement.id} /> : null}
          <input type="hidden" name="draft" value={JSON.stringify(draft)} />

          {movement ? null : (
            <div
              role="group"
              aria-label="Tipo de movimiento"
              className="flex flex-wrap self-start border border-stone-strong bg-ivory-soft"
            >
              {types.map((type) => (
                <button
                  key={type.value}
                  type="button"
                  aria-pressed={draft.type === type.value}
                  onClick={() => pickType(type.value)}
                  className="min-h-[42px] border-r border-stone-line px-3.5 text-[13px] text-ink-soft transition-colors duration-500 last:border-r-0 hover:bg-[#eae2d2] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold-deep aria-pressed:bg-primary aria-pressed:text-ivory"
                >
                  {type.label}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-3.5">
            <label className={fieldLabel}>
              Importe total
              <input
                inputMode="decimal"
                autoComplete="off"
                placeholder="0,00 €"
                value={draft.total}
                onChange={(event) => update({ total: event.target.value })}
                className="field px-3 text-sm font-normal"
              />
            </label>
            <label className={fieldLabel}>
              Concepto
              <input
                maxLength={200}
                autoComplete="off"
                placeholder="Compra, nómina, traspaso…"
                value={draft.description}
                onChange={(event) => update({ description: event.target.value })}
                className="field px-3 text-sm font-normal"
              />
            </label>
            <label className={fieldLabel}>
              Fecha
              <input
                type="date"
                required
                min="1970-01-01"
                max={madridDay(new Date())}
                value={draft.date}
                onChange={(event) => update({ date: event.target.value })}
                className="field px-3 text-sm font-normal"
              />
            </label>
          </div>

          {isTransfer ? (
            <label className={`${fieldLabel} max-w-[360px]`}>
              Sale de la cuenta
              <select
                value={draft.from}
                onChange={(event) => pickFrom(event.target.value)}
                className="field px-3 text-sm font-normal"
              >
                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <fieldset className="flex flex-col gap-3 border border-border bg-[#fffdf9] p-4">
            <legend className="px-1 text-[13px] font-semibold">
              {isTransfer
                ? "A qué cuentas llega"
                : draft.type === "income"
                  ? "En qué cuentas entra"
                  : "De qué cuentas sale"}
            </legend>
            {draft.lines.map((line, index) => {
              const last = index === draft.lines.length - 1;
              const amount = amounts[index];
              return (
                <div
                  key={index}
                  className="grid grid-cols-2 items-end gap-2.5 sm:grid-cols-[minmax(0,1fr)_128px_minmax(0,1.2fr)_auto_auto]"
                >
                  <label className={lineLabel}>
                    Cuenta
                    <select
                      value={line.account}
                      onChange={(event) => updateLine(index, { account: event.target.value })}
                      className="field px-3 text-sm text-ink"
                    >
                      {lineAccounts.map((account) => (
                        <option key={account.id} value={account.id}>
                          {account.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className={lineLabel}>
                    {last ? "Importe, el resto" : "Importe"}
                    <input
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="0,00"
                      // La última línea se lleva lo que falta hasta el total.
                      readOnly={last}
                      value={
                        last
                          ? amount === null || amount === undefined
                            ? ""
                            : formatMoney(decimal(amount))
                          : line.amount
                      }
                      onChange={(event) => updateLine(index, { amount: event.target.value })}
                      className="field w-full px-3 text-sm text-ink read-only:bg-ivory read-only:text-ink-soft"
                    />
                  </label>
                  <label className={lineLabel}>
                    Cuenta para
                    <select
                      value={line.budget}
                      onChange={(event) => updateLine(index, { budget: event.target.value })}
                      className="field px-3 text-sm text-ink"
                    >
                      <option value="">
                        {draft.type === "expense" ? "Ningún presupuesto" : "Ningún objetivo"}
                      </option>
                      {budgetOptions.map((budget) => (
                        <option key={budget.id} value={budget.id}>
                          {budget.name ?? "Presupuesto"}
                          {draft.type === "expense" && budget.direction === "saving"
                            ? " (objetivo)"
                            : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                  {isTransfer ? null : (
                    <label className="flex min-h-11 cursor-pointer items-center gap-2 text-[13px] text-ink">
                      <input
                        type="checkbox"
                        checked={line.pending}
                        onChange={(event) => updateLine(index, { pending: event.target.checked })}
                        className="size-[18px] accent-primary"
                      />
                      Pendiente
                    </label>
                  )}
                  {draft.lines.length > 1 ? (
                    <button
                      type="button"
                      aria-label={`Quitar la línea ${index + 1}`}
                      onClick={() =>
                        update({ lines: draft.lines.filter((_, i) => i !== index) })
                      }
                      className="action-secondary grid size-11 place-items-center rounded-control"
                    >
                      <MinusIcon aria-hidden="true" size={16} />
                    </button>
                  ) : null}
                </div>
              );
            })}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={addLine}
                disabled={isTransfer && draft.lines.length >= lineAccounts.length}
                className="action-secondary flex min-h-[42px] items-center gap-2 rounded-control px-3.5 text-[13px] font-medium disabled:opacity-50"
              >
                <PlusIcon aria-hidden="true" size={16} />
                Dividir en otra línea
              </button>
              <p
                role="status"
                className={`flex-[1_1_220px] text-xs ${problem ? "text-ink-muted" : "text-petrol"}`}
              >
                {problem ??
                  (draft.lines.length > 1
                    ? "Las líneas suman el total."
                    : "Todo el importe va en una línea.")}
              </p>
            </div>
          </fieldset>

          {isTransfer ? null : (
            <div className="max-w-[360px]">
              <SearchSelect
                label="Categoría, opcional"
                options={categories
                  .filter((category) => category.kind === draft.type)
                  .map((category) => ({ value: category.id, label: category.name }))}
                value={draft.category}
                emptyLabel="Sin categoría"
                up
                onChange={(category) => update({ category })}
                onEdit={setEditingCategory}
                onCreate={(name) =>
                  categoryFetcher.submit(
                    { intent: "create-category", name, kind: draft.type },
                    { method: "post", action: "/movements" },
                  )
                }
              />
            </div>
          )}

          {balances.length ? (
            <Outcome
              cells={[
                ...balances.map(({ account, change, balance }) => ({
                  label: `${account.name} quedará en`,
                  value: formatMoney(balance),
                  note: change
                    ? `${change > 0n ? "+" : "−"}${formatMoney(decimal(change < 0n ? -change : change))} respecto a ahora`
                    : "Sin cambios",
                  alert: balance.startsWith("-"),
                })),
                ...(debt && payment?.ok && payment.left
                  ? [
                      {
                        label: `Quedará por pagar de ${debt.name}`,
                        value: formatMoney(payment.left),
                        note: movement?.interest_amount
                          ? `Los intereses de este pago, ${formatMoney(movement.interest_amount)}, no cambian`
                          : undefined,
                      },
                    ]
                  : []),
              ]}
            />
          ) : null}

          {serverError ? (
            <p role="alert" className="text-sm text-danger">
              {serverError}
            </p>
          ) : null}
          <div className="mt-2 flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="action-secondary min-h-11 rounded-control px-4 text-sm font-medium"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={pending || problem !== null}
              className="action-primary min-h-11 rounded-control px-5 text-sm font-semibold transition-colors duration-500 disabled:opacity-50"
            >
              {pending ? "Guardando…" : movement ? "Guardar cambios" : "Guardar movimiento"}
            </button>
          </div>
        </fetcher.Form>
      </DashboardDialog>
      {category ? <CategoryDialog category={category} onClose={closeCategory} /> : null}
    </>
  );
}
