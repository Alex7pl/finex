import type { SourceDto } from "@finex/shared/ledger/ledger.schema.js";
import { cents, formatMoney } from "@finex/shared/money.js";
import { periods } from "@finex/shared/movements/movements.filters.js";
import type { TransactionDetail } from "@finex/shared/transactions/transactions.schema.js";
import { ListIcon, PlusIcon } from "@phosphor-icons/react";
import { useCallback, useState } from "react";
import { PaintDefs } from "@/components/art/Paint.js";
import { DashboardBackdrop } from "../../dashboard/components/DashboardBackdrop.js";
import {
  DashboardSidebar,
  MobileNavigation,
} from "../../dashboard/components/DashboardNavigation.js";
import { ProfileDialog } from "../../dashboard/components/ProfileDialog.js";
import type { MovementsData } from "../movements.types.js";
import { DeleteMovementDialog } from "./DeleteMovementDialog.js";
import { MovementDetail } from "./MovementDetail.js";
import { MovementDialog } from "./MovementDialog.js";
import { MovementFiltersBar } from "./MovementFiltersBar.js";
import { MovementList } from "./MovementList.js";

/* El diálogo guarda su movimiento: al eliminarlo, el detalle desaparece antes de que se cierre. */
type OpenDialog =
  | { kind: "create" }
  | { kind: "edit"; movement: TransactionDetail; debt: SourceDto | null }
  | { kind: "delete"; movement: TransactionDetail }
  | null;

const signed = (value: string) =>
  `${cents(value) > 0n ? "+" : ""}${formatMoney(value)}`;

export function MovementsPage({ data }: { data: MovementsData }) {
  const { user, list, filters, accounts, detail, debt } = data;
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const closeProfile = useCallback(() => setProfileOpen(false), []);
  const closeDialog = useCallback(() => setDialog(null), []);
  const summary = [
    { label: "Entradas", value: formatMoney(list.summary.income), color: "text-petrol" },
    { label: "Salidas", value: formatMoney(list.summary.expense), color: "text-terracotta-deep" },
    { label: "Balance", value: signed(list.summary.net), color: "" },
    {
      label: "Movido entre tus cuentas",
      value: formatMoney(list.summary.moved),
      color: "text-ink-muted",
    },
  ];

  return (
    <div className="relative min-h-screen bg-canvas font-sans text-ink">
      <PaintDefs />
      <DashboardBackdrop />
      <DashboardSidebar
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        user={user}
        current="movements"
        onOpenProfile={() => {
          setMenuOpen(false);
          setProfileOpen(true);
        }}
      />
      <div className="relative z-10 lg:pl-[248px]">
        <main className="mx-auto flex max-w-[1320px] flex-col gap-8 px-4 pb-32 pt-8 sm:px-6 sm:pt-10 lg:px-10 lg:pb-16">
          <header className="fx-in flex flex-wrap items-end justify-between gap-5">
            <div className="flex flex-col gap-1.5">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-gold-ink">
                {periods.find((period) => period.value === filters.period)!.label}
              </p>
              <h1 className="font-serif text-[44px] font-normal leading-none tracking-[-0.015em] sm:text-[52px]">
                Tus <em className="italic">movimientos</em>
              </h1>
              <p className="mt-1 text-sm text-ink-muted">
                Qué entra, qué sale, en qué cuenta se nota y para qué objetivo cuenta.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDialog({ kind: "create" })}
                disabled={accounts.length === 0}
                title={accounts.length === 0 ? "Crea antes una cuenta" : undefined}
                className="action-primary flex min-h-11 items-center gap-2 rounded-control px-[18px] text-sm font-medium disabled:opacity-50"
              >
                <PlusIcon aria-hidden="true" size={16} />
                Nuevo movimiento
              </button>
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-label="Abrir menú"
                aria-expanded={menuOpen}
                className="action-secondary grid size-11 place-items-center rounded-control lg:hidden"
              >
                <ListIcon size={18} aria-hidden="true" />
              </button>
            </div>
          </header>

          <section aria-label="Resumen de los movimientos filtrados">
            <dl className="polyptych fx-in fx-d1 grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))]">
              {summary.map((item) => (
                <div key={item.label} className="flex flex-col gap-2 bg-ivory-soft px-[22px] py-[18px]">
                  <dt className="text-[13px] font-medium text-ink-muted">{item.label}</dt>
                  <dd className={`font-serif text-[34px] leading-none tabular-nums ${item.color}`}>
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <MovementFiltersBar data={data} />

          <div className="flex flex-wrap items-start gap-6">
            <MovementList data={data} />
            {detail ? (
              <MovementDetail
                key={detail.id}
                data={data}
                onEdit={() => setDialog({ kind: "edit", movement: detail, debt })}
                onDelete={() => setDialog({ kind: "delete", movement: detail })}
              />
            ) : null}
          </div>
        </main>
      </div>
      <MobileNavigation
        user={user}
        current="movements"
        onOpenProfile={() => setProfileOpen(true)}
      />
      {dialog?.kind === "create" ? <MovementDialog data={data} onClose={closeDialog} /> : null}
      {dialog?.kind === "edit" ? (
        <MovementDialog
          data={data}
          movement={dialog.movement}
          debt={dialog.debt}
          onClose={closeDialog}
        />
      ) : null}
      {dialog?.kind === "delete" ? (
        <DeleteMovementDialog movement={dialog.movement} onClose={closeDialog} />
      ) : null}
      {profileOpen ? <ProfileDialog user={user} onClose={closeProfile} /> : null}
    </div>
  );
}
