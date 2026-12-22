import {
  ArrowRightIcon,
  ListIcon,
  PencilSimpleIcon,
  PlusIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import { useCallback, useState } from "react";
import { Link } from "react-router";
import type { UpdatedAccount } from "@finex/shared/accounts/accounts.schema.js";
import { PaintDefs } from "@/components/art/Paint.js";
import { DashboardBackdrop } from "../../dashboard/components/DashboardBackdrop.js";
import {
  DashboardSidebar,
  MobileNavigation,
} from "../../dashboard/components/DashboardNavigation.js";
import { ProfileDialog } from "../../dashboard/components/ProfileDialog.js";
import { cents, decimal, formatMoney } from "../../dashboard/dashboard-money.js";
import type { AccountsData } from "../accounts.types.js";
import {
  AccountFormDialog,
  DeleteAccountDialog,
  TransferDialog,
} from "./AccountDialogs.js";
import { AccountMark } from "./AccountMark.js";

type OpenDialog =
  | { kind: "create" }
  | { kind: "edit"; account: UpdatedAccount }
  | { kind: "transfer"; fromId: string }
  | { kind: "delete"; account: UpdatedAccount }
  | null;

const shortDate = new Intl.DateTimeFormat("es-ES", {
  day: "2-digit",
  month: "short",
  timeZone: "Europe/Madrid",
});

const quietAction =
  "rounded-control text-ink-soft transition-colors duration-500 hover:bg-[#eae2d2] hover:text-ink focus-visible:outline-2 focus-visible:outline-gold-deep";

export function AccountsPage({ data }: { data: AccountsData }) {
  const { user, accounts, transfers } = data;
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const closeDialog = useCallback(() => setDialog(null), []);
  const closeProfile = useCallback(() => setProfileOpen(false), []);

  const total = accounts.reduce((sum, account) => sum + cents(account.balance), 0n);
  const positive = accounts.reduce(
    (sum, account) => sum + (cents(account.balance) > 0n ? cents(account.balance) : 0n),
    0n,
  );
  const share = (balance: string) =>
    positive > 0n && cents(balance) > 0n
      ? Math.round((Number(cents(balance)) / Number(positive)) * 100)
      : 0;
  const canTransfer = accounts.length > 1;

  return (
    <div className="relative min-h-screen bg-canvas font-sans text-ink">
      <PaintDefs />
      <DashboardBackdrop />
      <DashboardSidebar
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        user={user}
        current="accounts"
        onOpenProfile={() => {
          setMenuOpen(false);
          setProfileOpen(true);
        }}
      />
      <div className="relative z-10 lg:pl-[248px]">
        <main className="mx-auto flex max-w-[1240px] flex-col gap-10 px-4 pb-32 pt-8 sm:px-6 sm:pt-10 lg:px-10 lg:pb-16">
          <header className="fx-in flex items-end justify-between gap-6">
            <div className="flex flex-col gap-1.5">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-gold-ink">
                {accounts.length === 1 ? "1 cuenta" : `${accounts.length} cuentas`}
              </p>
              <h1 className="font-serif text-[44px] font-normal leading-none tracking-[-0.015em] sm:text-[52px]">
                Tus <em className="italic">cuentas</em>
              </h1>
              <p className="mt-1 text-sm text-ink-muted">
                Dónde está tu dinero, y cómo moverlo entre tus cuentas.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Abrir menú"
              aria-expanded={menuOpen}
              className="action-secondary grid size-11 place-items-center rounded-control lg:hidden"
            >
              <ListIcon size={18} aria-hidden="true" />
            </button>
          </header>

          <section
            aria-labelledby="accounts-total-title"
            className="fx-in fx-d1 flex flex-wrap items-end justify-between gap-8 border-b border-border pb-7"
          >
            <div className="flex flex-col gap-2">
              <h2 id="accounts-total-title" className="text-[13px] font-medium text-ink-muted">
                Total en tus cuentas
              </h2>
              <p className="font-serif text-[52px] leading-[0.95] tracking-[-0.01em] tabular-nums sm:text-[64px]">
                {formatMoney(decimal(total))}
              </p>
            </div>
            {positive > 0n ? (
              <div className="flex max-w-[620px] flex-[1_1_420px] flex-col gap-3">
                <div
                  role="img"
                  aria-label="Reparto del dinero entre cuentas"
                  className="flex h-2 gap-0.5"
                >
                  {accounts
                    .filter((account) => cents(account.balance) > 0n)
                    .map((account) => (
                      <span
                        key={account.id}
                        title={account.name}
                        className="bg-stone-strong"
                        style={{
                          flex: `${Number(cents(account.balance))} 1 0`,
                          backgroundColor: account.color ?? undefined,
                        }}
                      />
                    ))}
                </div>
                <ul className="flex flex-wrap gap-x-[18px] gap-y-1.5 text-xs text-ink-muted">
                  {accounts
                    .filter((account) => cents(account.balance) > 0n)
                    .map((account) => (
                      <li key={account.id} className="flex items-center gap-1.5">
                        <AccountMark color={account.color} />
                        {account.name}
                        <span className="tabular-nums text-ink">
                          {share(account.balance)} %
                        </span>
                      </li>
                    ))}
                </ul>
              </div>
            ) : null}
          </section>

          <section aria-labelledby="accounts-list-title" className="flex flex-col gap-4">
            <h2 id="accounts-list-title" className="text-[15px] font-semibold">
              Cuentas
            </h2>
            <ul className="polyptych grid-cols-[repeat(auto-fill,minmax(min(100%,272px),1fr))]">
              {accounts.map((account) => (
                <li
                  key={account.id}
                  className="fx-cell flex min-h-[236px] flex-col gap-[18px] bg-ivory-soft px-6 pb-5 pt-6"
                >
                  <div className="flex items-center gap-3">
                    <AccountMark color={account.color} size="lg" />
                    <h3 className="min-w-0 flex-1 truncate text-[15px] font-semibold">
                      {account.name}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setDialog({ kind: "edit", account })}
                      aria-label={`Editar ${account.name}`}
                      title="Editar cuenta"
                      className={`-mr-3 grid size-9 place-items-center ${quietAction}`}
                    >
                      <PencilSimpleIcon size={16} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDialog({ kind: "delete", account })}
                      aria-label={`Eliminar ${account.name}`}
                      title="Eliminar cuenta"
                      className={`-mr-2 grid size-9 place-items-center ${quietAction}`}
                    >
                      <TrashIcon size={16} aria-hidden="true" />
                    </button>
                  </div>
                  <p
                    className={`mt-auto font-serif text-[38px] leading-none tabular-nums ${cents(account.balance) < 0n ? "text-danger" : ""}`}
                  >
                    {formatMoney(account.balance)}
                  </p>
                  <div className="flex items-center justify-between gap-3 border-t border-stone-line pt-3.5">
                    <span className="text-xs tabular-nums text-ink-muted">
                      {share(account.balance)} % del total
                    </span>
                    {canTransfer ? (
                      <button
                        type="button"
                        onClick={() => setDialog({ kind: "transfer", fromId: account.id })}
                        className={`-mr-2.5 flex min-h-9 items-center gap-1.5 px-2.5 text-[13px] font-medium ${quietAction}`}
                      >
                        Mover dinero
                        <ArrowRightIcon size={14} aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
              <li className="fx-cell flex bg-background">
                <button
                  type="button"
                  onClick={() => setDialog({ kind: "create" })}
                  className="flex min-h-[236px] flex-1 flex-col items-center justify-center gap-3 p-6 text-ink-soft transition-colors duration-500 hover:bg-[#efe6d4] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-gold-deep"
                >
                  <span
                    aria-hidden="true"
                    className="grid h-[54px] w-11 place-items-center rounded-[999px_999px_0_0] border border-dashed border-gold-deep text-gold-ink"
                  >
                    <PlusIcon size={18} />
                  </span>
                  <span className="text-sm font-medium">Añadir una cuenta</span>
                  <span className="max-w-[200px] text-center text-xs text-ink-muted">
                    {accounts.length === 0
                      ? "Crea tu primera cuenta para empezar"
                      : "Con su nombre y su color"}
                  </span>
                </button>
              </li>
            </ul>
          </section>

          <section aria-labelledby="accounts-transfers-title" className="flex flex-col gap-4">
            <div className="flex items-baseline justify-between gap-4">
              <h2 id="accounts-transfers-title" className="text-[15px] font-semibold">
                Últimas transferencias
              </h2>
              <Link
                to="/movements"
                className="text-[13px] text-petrol underline-offset-4 hover:underline"
              >
                Ver todos los movimientos
              </Link>
            </div>
            {transfers.length === 0 ? (
              <p className="border border-[#d3c8b3] bg-ivory-soft p-6 text-sm text-ink-muted">
                Aún no has movido dinero entre tus cuentas.
              </p>
            ) : (
              <ul className="border border-[#d3c8b3] bg-ivory-soft px-6">
                {transfers.map((transfer) => {
                  const destination = transfer.splits[0]?.account;
                  return (
                    <li
                      key={transfer.id}
                      className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-stone-line py-4 last:border-0"
                    >
                      <span className="w-16 font-mono text-[11px] uppercase tracking-[0.08em] text-gold-ink">
                        {shortDate.format(new Date(transfer.created_at))}
                      </span>
                      <span className="flex min-w-0 flex-[1_1_280px] items-center gap-2.5 text-sm">
                        <span className="flex items-center gap-1.5">
                          <AccountMark color={transfer.from_account?.color ?? null} />
                          {transfer.from_account?.name ?? "Origen sin cuenta"}
                        </span>
                        <ArrowRightIcon
                          size={16}
                          className="shrink-0 text-gold-deep"
                          aria-label="a"
                          role="img"
                        />
                        <span className="flex items-center gap-1.5">
                          <AccountMark color={destination?.color ?? null} />
                          {destination?.name ?? "Sin destino"}
                        </span>
                      </span>
                      <span className="flex-[1_1_160px] text-[13px] text-ink-muted">
                        {transfer.description || "Sin concepto"}
                      </span>
                      <strong className="text-sm font-semibold tabular-nums">
                        {formatMoney(transfer.amount.replace(/^-/, ""))}
                      </strong>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </main>
      </div>
      <MobileNavigation
        user={user}
        current="accounts"
        onOpenProfile={() => setProfileOpen(true)}
      />
      {dialog?.kind === "create" ? <AccountFormDialog onClose={closeDialog} /> : null}
      {dialog?.kind === "edit" ? (
        <AccountFormDialog account={dialog.account} onClose={closeDialog} />
      ) : null}
      {dialog?.kind === "transfer" ? (
        <TransferDialog
          accounts={accounts}
          initialFromId={dialog.fromId}
          onClose={closeDialog}
        />
      ) : null}
      {dialog?.kind === "delete" ? (
        <DeleteAccountDialog account={dialog.account} onClose={closeDialog} />
      ) : null}
      {profileOpen ? <ProfileDialog user={user} onClose={closeProfile} /> : null}
    </div>
  );
}
