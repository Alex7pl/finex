import { ArrowRightIcon, CheckIcon, PencilSimpleIcon, TrashIcon, XIcon } from "@phosphor-icons/react";
import { useCallback, useEffect, useState } from "react";
import { Link, useFetcher } from "react-router";
import type { TransactionDetail } from "@finex/shared/transactions/transactions.schema.js";
import { SearchSelect } from "@/components/ui/SearchSelect.js";
import { notify } from "@/libs/notifications.js";
import { AccountMark } from "../../accounts/components/AccountMark.js";
import { fallbackAccountColor } from "../../accounts/accounts.form.js";
import { cents, decimal, formatMoney } from "../../dashboard/dashboard-money.js";
import { movementsHref } from "../movements.filters.js";
import {
  destinations,
  kindColor,
  kindLabel,
  longDate,
  movementTitle,
  stateLabel,
  transactionAmount,
} from "../movements.format.js";
import type { MovementsActionData, MovementsData } from "../movements.types.js";
import { CategoryDialog } from "./CategoryDialog.js";

type Node = { key: string; name: string; sub: string; color?: string | null };

/* Extremos del movimiento: quién pone el dinero y quién lo recibe. */
function endpoints(movement: TransactionDetail): { from: Node[]; to: Node[] } {
  const accounts: Node[] = destinations(movement).map((account) => ({
    key: account.id,
    name: account.name,
    sub: "Cuenta",
    color: account.color,
  }));
  if (movement.kind === "transfer")
    return {
      from: [
        {
          key: "from",
          name: movement.from_account?.name ?? "Origen sin cuenta",
          sub: "Cuenta",
          color: movement.from_account?.color ?? null,
        },
      ],
      to: accounts,
    };
  if (movement.kind === "income")
    return {
      from: [
        {
          key: "source",
          name: movement.source?.name ?? "Ingreso",
          sub: movement.source ? "Ingreso recurrente" : "Origen sin registrar",
        },
      ],
      to: accounts,
    };
  const budgets = movement.splits.flatMap((split) => (split.budget ? [split.budget] : []));
  return {
    from: accounts,
    to: budgets.length
      ? [...new Map(budgets.map((budget) => [budget.id, budget])).values()].map((budget) => ({
          key: budget.id,
          name: budget.name ?? "Presupuesto",
          sub: budget.direction === "saving" ? "Objetivo" : "Presupuesto",
        }))
      : [
          {
            key: "expense",
            name: movement.source?.name ?? "Gasto",
            sub: "Sin presupuesto",
          },
        ],
  };
}

function Nodes({ title, items }: { title: string; items: readonly Node[] }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted">
        {title}
      </span>
      {items.map((item) => (
        <span
          key={item.key}
          className="flex min-h-11 items-center gap-2 border border-border bg-[#fffdf9] px-3 py-2 text-[13px] font-medium"
        >
          {item.color === undefined ? null : <AccountMark color={item.color} />}
          <span className="min-w-0">
            {item.name}
            <span className="block text-[11px] font-normal text-ink-muted">{item.sub}</span>
          </span>
        </span>
      ))}
    </div>
  );
}

const heading = "text-[13px] font-semibold";
const block = "flex flex-col border-b border-stone-line px-6 py-[22px]";

const headerAction = "action-secondary grid size-9 shrink-0 place-items-center rounded-control";

export function MovementDetail({
  data,
  onEdit,
  onDelete,
}: {
  data: MovementsData;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const movement = data.detail!;
  const fetcher = useFetcher<MovementsActionData>();
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const closeCategory = useCallback(() => setEditingCategory(null), []);
  const editedCategory = data.categories.find((item) => item.id === editingCategory);
  const pending = fetcher.state !== "idle";
  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok)
      notify.success(fetcher.data.message);
  }, [fetcher.state, fetcher.data]);
  const error =
    fetcher.state === "idle" && fetcher.data && !fetcher.data.ok
      ? fetcher.data.message
      : null;
  const send = (fields: Record<string, string>) =>
    fetcher.submit(
      { movement_id: movement.id, ...fields },
      { method: "post", action: "/movements" },
    );
  const { from, to } = endpoints(movement);
  // Las barras comparan el saldo de cada cuenta antes y después, a la misma escala.
  const scale = movement.effects.reduce((max, effect) => {
    const values = [cents(effect.before), cents(effect.after)].map((value) =>
      value < 0n ? -value : value,
    );
    return values.reduce((a, b) => (b > a ? b : a), max);
  }, 1n);
  const width = (value: string) => {
    const amount = cents(value);
    return `${Number(((amount < 0n ? -amount : amount) * 100n) / scale)}%`;
  };
  const settleLabel =
    movement.kind === "income" ? "Marcar como cobrado" : "Marcar como pagado";
  const categories = data.categories.filter((category) => category.kind === movement.kind);

  return (
    <aside
      aria-labelledby="movement-detail-title"
      className="flex min-w-0 max-w-[440px] flex-[1_1_340px] flex-col border border-[#d3c8b3] bg-ivory-soft"
    >
      <div className={`${block} gap-2.5`}>
        <div className="flex items-start justify-between gap-3">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-gold-ink">
            {kindLabel(movement.kind)} · {stateLabel(movement.state)}
          </p>
          <div className="-mr-2 -mt-2 flex gap-1.5">
            <button
              type="button"
              onClick={onEdit}
              aria-label="Editar movimiento"
              title="Editar"
              className={headerAction}
            >
              <PencilSimpleIcon aria-hidden="true" size={16} />
            </button>
            <button
              type="button"
              onClick={onDelete}
              aria-label="Eliminar movimiento"
              title="Eliminar"
              className={headerAction}
            >
              <TrashIcon aria-hidden="true" size={16} />
            </button>
            <Link
              to={movementsHref(data.filters, { page: data.filters.page, movement: null })}
              preventScrollReset
              aria-label="Cerrar detalle"
              className={headerAction}
            >
              <XIcon aria-hidden="true" size={14} />
            </Link>
          </div>
        </div>
        <h2 id="movement-detail-title" className="text-[17px] font-semibold">
          {movementTitle(movement)}
        </h2>
        <p
          className={`font-serif text-[46px] leading-none tabular-nums ${kindColor(movement.kind)}`}
        >
          {transactionAmount(movement)}
        </p>
        <p className="text-[13px] text-ink-muted first-letter:uppercase">
          {longDate(movement.created_at)}
        </p>
      </div>

      <div className={`${block} gap-3`}>
        <h3 className={heading}>De dónde sale y a dónde va</h3>
        <div className="grid grid-cols-[minmax(0,1fr)_28px_minmax(0,1fr)] items-center gap-2">
          <Nodes title="Sale de" items={from} />
          <ArrowRightIcon aria-hidden="true" size={24} className="mt-[18px] text-gold-deep" />
          <Nodes title="Va a" items={to} />
        </div>
      </div>

      <div className={`${block} gap-2.5`}>
        <div className="flex items-baseline justify-between gap-2">
          <h3 className={heading}>Cómo se reparte</h3>
          <span className="text-xs text-ink-muted">
            {movement.splits.length === 1 ? "1 línea" : `${movement.splits.length} líneas`}
          </span>
        </div>
        <ul className="flex flex-col gap-2.5">
          {movement.splits.map((line) => (
            <li
              key={line.id}
              className="flex flex-col gap-2 border border-border bg-[#fffdf9] p-3"
            >
              <div className="flex items-center justify-between gap-2 text-[13px]">
                <span className="flex min-w-0 items-center gap-2 font-medium">
                  <AccountMark color={line.account.color} />
                  {line.account.name}
                </span>
                <span className="whitespace-nowrap font-semibold tabular-nums">
                  {formatMoney(line.amount.replace(/^-/, ""))}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className={line.budget ? "text-gold-ink" : "text-ink-muted"}>
                  {line.budget
                    ? `Cuenta para ${line.budget.name ?? "un presupuesto"}`
                    : "Sin presupuesto ni objetivo"}
                </span>
                {line.state === "Completed" ? (
                  <span className="text-ink-muted">Completado</span>
                ) : (
                  <span className="border border-dashed border-gold-deep px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-gold-ink">
                    Pendiente
                  </span>
                )}
              </div>
              {/* La API solo deja completar líneas de ingresos y gastos. */}
              {line.state === "Pending" && movement.kind !== "transfer" ? (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => send({ intent: "settle", line_id: line.id })}
                  className="action-secondary flex min-h-[42px] items-center gap-2 self-start rounded-control px-3.5 text-[13px] font-medium disabled:opacity-50"
                >
                  <CheckIcon aria-hidden="true" size={16} />
                  {settleLabel}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
      </div>

      <div className={`${block} gap-4`}>
        <h3 className={heading}>Tu saldo, antes y después</h3>
        {movement.effects.map((effect) => {
          const delta = cents(effect.after) - cents(effect.before);
          return (
            <div key={effect.account.id} className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-[13px] font-medium">
                  <AccountMark color={effect.account.color} />
                  {effect.account.name}
                </span>
                <span
                  className={`font-mono text-xs tabular-nums ${delta > 0n ? "text-petrol" : delta < 0n ? "text-terracotta-deep" : "text-ink-muted"}`}
                >
                  {delta === 0n
                    ? "Sin cambios"
                    : `${delta > 0n ? "+" : "−"}${formatMoney(decimal(delta < 0n ? -delta : delta))}`}
                </span>
              </div>
              <dl className="grid grid-cols-[58px_minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-1 text-xs tabular-nums">
                <dt className="text-ink-muted">Antes</dt>
                <dd aria-hidden="true" className="h-1.5 bg-stone-line">
                  <span className="block h-1.5 bg-stone-strong" style={{ width: width(effect.before) }} />
                </dd>
                <dd className="text-right text-ink-muted">{formatMoney(effect.before)}</dd>
                <dt className="font-medium">Después</dt>
                <dd aria-hidden="true" className="h-1.5 bg-stone-line">
                  <span
                    className="block h-1.5"
                    style={{
                      width: width(effect.after),
                      backgroundColor: effect.account.color ?? fallbackAccountColor,
                    }}
                  />
                </dd>
                <dd className="text-right font-semibold">{formatMoney(effect.after)}</dd>
              </dl>
              {cents(effect.pending) > 0n ? (
                <p className="border border-dashed border-gold-deep bg-[#fbf3e2] px-2.5 py-2 text-xs text-secondary-foreground">
                  Quedan {formatMoney(effect.pending)} pendientes en esta cuenta. El saldo
                  cambiará cuando los completes.
                </p>
              ) : null}
            </div>
          );
        })}
      </div>

      <dl className={`${block} grid grid-cols-[auto_1fr] gap-x-5 gap-y-2.5 text-[13px]`}>
        <dt className="text-ink-muted">Categoría</dt>
        <dd>{movement.category?.name ?? (movement.kind === "transfer" ? "No lleva" : "Sin categoría")}</dd>
        <dt className="text-ink-muted">Recurrente</dt>
        <dd>{movement.source?.name ?? "No"}</dd>
        <dt className="text-ink-muted">Estado</dt>
        <dd>{stateLabel(movement.state)}</dd>
      </dl>

      <div className="flex flex-col gap-4 px-6 pb-[22px] pt-[18px]">
        {movement.kind === "transfer" ? null : (
          <div className="flex flex-col gap-1.5">
            <SearchSelect
              key={movement.id}
              label="Cambiar categoría"
              options={categories.map((category) => ({
                value: category.id,
                label: category.name,
              }))}
              value={movement.category_id}
              emptyLabel="Sin categoría"
              up
              onChange={(category) =>
                send({ intent: "set-category", category_id: category ?? "" })
              }
              onEdit={setEditingCategory}
              onCreate={(name) =>
                send({ intent: "create-category", name, kind: movement.kind })
              }
            />
            <p className="text-xs text-ink-muted">
              La categoría solo sirve para filtrar. No cambia presupuestos ni objetivos.
            </p>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {movement.effects.map((effect) => (
            <Link
              key={effect.account.id}
              to={movementsHref(data.filters, {
                accounts: [effect.account.id],
                movement: movement.id,
              })}
              preventScrollReset
              className="action-secondary flex min-h-[42px] items-center rounded-control px-3.5 text-[13px] font-medium"
            >
              Ver solo {effect.account.name}
            </Link>
          ))}
        </div>
      </div>
      {editedCategory ? (
        <CategoryDialog category={editedCategory} onClose={closeCategory} />
      ) : null}
    </aside>
  );
}
