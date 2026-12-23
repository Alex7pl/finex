import { sourcesWidget } from "@finex/shared/dashboard/dashboard.widgets.js";
import type { SourceKind } from "@finex/shared/ledger/ledger.schema.js";
import { sourcesCopy } from "@finex/shared/sources/sources.copy.js";
import { LevelOrb } from "@/components/art/Paint.js";
import { shelfHref } from "@/libs/shelf-url.js";
import type { DashboardWidgetProps } from "../dashboard.types.js";
import { WidgetEmpty, WidgetRow, WidgetRows, WidgetShell } from "./WidgetShell.js";

/* Ingresos fijos y Deudas son el mismo widget, como sus páginas. */
function SourcesWidget({ kind, dashboard }: DashboardWidgetProps & { kind: SourceKind }) {
  const { path } = sourcesCopy[kind];
  const shell = { widget: kind === "income" ? "incomes" : "debts", to: path } as const;
  const summary = sourcesWidget(kind, dashboard);
  if (!summary)
    return (
      <WidgetShell {...shell}>
        <WidgetEmpty widget={shell.widget} />
      </WidgetShell>
    );

  const { rows, ...figures } = summary;
  return (
    <WidgetShell {...shell} {...figures}>
      <WidgetRows items={rows}>
        {({ id, name, card }) => (
          <WidgetRow
            key={id}
            to={shelfHref(path, { status: "all", selected: id })}
            mark={
              <LevelOrb
                percent={card.fill}
                label={`${name}: ${card.status}`}
                size={40}
                tone={card.tone}
                dashed={card.dashed}
              />
            }
            name={name}
            line={card.line}
            tone={card.alert ? "alert" : "ok"}
            big={card.big}
            sub={card.fixed ? card.status : card.sub}
          />
        )}
      </WidgetRows>
    </WidgetShell>
  );
}

export const IncomesWidget = (props: DashboardWidgetProps) => (
  <SourcesWidget kind="income" {...props} />
);
export const DebtsWidget = (props: DashboardWidgetProps) => (
  <SourcesWidget kind="debt" {...props} />
);
