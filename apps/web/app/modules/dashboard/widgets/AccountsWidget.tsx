import { ArrowRightIcon } from "@phosphor-icons/react";
import { Link } from "react-router";
import { AccountMark } from "@/modules/accounts/components/AccountMark.js";
import type { DashboardWidgetProps } from "../dashboard.types.js";
import { formatMoney } from "../dashboard-money.js";

export function AccountsWidget({
  dashboard: { accounts },
}: DashboardWidgetProps) {
  const positive = accounts.reduce(
    (sum, account) => sum + Math.max(0, Number(account.balance)),
    0,
  );
  return (
    <section
      id="cuentas"
      className="group relative flex h-full min-h-[300px] flex-col gap-4 bg-ivory-soft p-7 transition-colors duration-500 has-[a:hover]:bg-[#f6f0e4]"
      aria-labelledby="accounts-title"
    >
      {/* Todo el widget lleva a Cuentas: el enlace del título se extiende sobre la tarjeta. */}
      <h2 id="accounts-title" className="text-[15px] font-semibold text-ink">
        <Link
          to="/accounts"
          className="flex items-center justify-between gap-3 after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-4 focus-visible:after:outline-gold-deep"
        >
          Mis cuentas
          <span className="flex items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors duration-500 group-has-[a:hover]:text-ink">
            Ver cuentas
            <ArrowRightIcon size={14} aria-hidden="true" />
          </span>
        </Link>
      </h2>
      <p className="text-xs text-ink-muted">
        Saldos actuales · movimientos completados
      </p>
      {accounts.length === 0 ? (
        <p className="my-auto text-sm text-ink-muted">
          Todavía no tienes cuentas.
        </p>
      ) : (
        <>
          {positive > 0 && (
            <div
              aria-label="Distribución de saldos positivos"
              className="flex h-1.5 gap-0.5"
            >
              {accounts
                .filter((account) => Number(account.balance) > 0)
                .map((account) => (
                  <span
                    key={account.id}
                    title={account.name}
                    className="bg-primary"
                    style={{
                      flex: `${Number(account.balance) / positive} 1 0`,
                      backgroundColor: account.color ?? undefined,
                    }}
                  />
                ))}
            </div>
          )}
          <ul className="mt-auto flex flex-col">
            {accounts.map((account) => (
              <li
                key={account.id}
                className="flex items-center justify-between gap-3 border-b border-stone-line py-3 last:border-0"
              >
                <span className="flex items-center gap-3">
                  <AccountMark color={account.color} />
                  <strong className="text-[13px] font-semibold text-ink">
                    {account.name}
                  </strong>
                </span>
                <strong className="text-sm font-semibold tabular-nums text-ink">
                  {formatMoney(account.balance)}
                </strong>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
