import { accountsSummary } from "@finex/shared/dashboard/dashboard.widgets.js";
import { cents, formatMoney } from "@finex/shared/money.js";
import { AccountMark } from "@/modules/accounts/components/AccountMark.js";
import type { DashboardWidgetProps } from "../dashboard.types.js";
import { WidgetEmpty, WidgetRow, WidgetRows, WidgetShell } from "./WidgetShell.js";

/* El reparto del dinero, con la misma barra que la página de Cuentas. */
export function AccountsWidget({ dashboard }: DashboardWidgetProps) {
  const shell = { widget: "accounts", to: "/accounts" } as const;
  const summary = accountsSummary(dashboard);
  if (!summary)
    return (
      <WidgetShell {...shell}>
        <WidgetEmpty widget="accounts" />
      </WidgetShell>
    );

  return (
    <WidgetShell
      {...shell}
      label={summary.label}
      figure={
        summary.positive.length ? (
          <div
            role="img"
            aria-label="Reparto del dinero entre cuentas"
            className="my-2 flex h-2 gap-0.5"
          >
            {summary.positive.map((account) => (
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
      line={summary.line}
    >
      <WidgetRows items={summary.rows} limit={4}>
        {({ account, line }) => (
          <WidgetRow
            key={account.id}
            to="/accounts"
            mark={<AccountMark color={account.color} size="lg" />}
            name={account.name}
            line={line}
            tone="muted"
            big={formatMoney(account.balance)}
            danger={cents(account.balance) < 0n}
          />
        )}
      </WidgetRows>
    </WidgetShell>
  );
}
