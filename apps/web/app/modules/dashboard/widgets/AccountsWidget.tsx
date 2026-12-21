import { AccountMark } from "@/modules/accounts/components/AccountMark.js";
import type { DashboardWidgetProps } from "../dashboard.types.js";
import { cents, decimal, formatMoney } from "../dashboard-money.js";
import { WidgetEmpty, WidgetRow, WidgetRows, WidgetShell } from "./WidgetShell.js";

/* Dónde está el dinero. El total ya lo dice el panel del dinero disponible:
   aquí va el reparto, con la misma barra que la página de Cuentas. */
export function AccountsWidget({ dashboard: { accounts } }: DashboardWidgetProps) {
  const shell = { id: "cuentas", title: "Cuentas", to: "/accounts", door: "Ver cuentas" };
  if (!accounts.length)
    return (
      <WidgetShell {...shell}>
        <WidgetEmpty>Todavía no tienes cuentas.</WidgetEmpty>
      </WidgetShell>
    );

  const sorted = [...accounts].sort((a, b) => Number(cents(b.balance) - cents(a.balance)));
  const total = accounts.reduce((sum, account) => sum + cents(account.balance), 0n);
  const positive = sorted.filter((account) => cents(account.balance) > 0n);
  const held = positive.reduce((sum, account) => sum + Number(cents(account.balance)), 0);
  const share = (balance: string) =>
    held > 0 && cents(balance) > 0n
      ? Math.round((Number(cents(balance)) / held) * 100)
      : 0;
  return (
    <WidgetShell
      {...shell}
      label={`${formatMoney(decimal(total))} en ${accounts.length === 1 ? "1 cuenta" : `${accounts.length} cuentas`}`}
      figure={
        positive.length ? (
          <div
            role="img"
            aria-label="Reparto del dinero entre cuentas"
            className="my-2 flex h-2 gap-0.5"
          >
            {positive.map((account) => (
              <span
                key={account.id}
                title={account.name}
                className="min-w-0.5 bg-stone-strong"
                style={{
                  flex: `${Number(cents(account.balance))} 1 0`,
                  backgroundColor: account.color ?? undefined,
                }}
              />
            ))}
          </div>
        ) : undefined
      }
      line={
        positive.length
          ? `El ${share(positive[0].balance)} % está en ${positive[0].name}`
          : undefined
      }
    >
      <WidgetRows items={sorted} limit={4}>
        {(account) => (
          <WidgetRow
            key={account.id}
            to="/accounts"
            mark={<AccountMark color={account.color} size="lg" />}
            name={account.name}
            line={`${share(account.balance)} % del total`}
            tone="muted"
            big={formatMoney(account.balance)}
            danger={cents(account.balance) < 0n}
          />
        )}
      </WidgetRows>
    </WidgetShell>
  );
}
