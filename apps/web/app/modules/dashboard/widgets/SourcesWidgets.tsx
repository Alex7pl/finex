import { LevelOrb } from "@/components/art/Paint.js";
import { eur } from "../../planning/planning.metrics.js";
import { sourcesCopy } from "../../sources/sources.copy.js";
import {
  matchesStatus,
  monthName,
  sourceCard,
  sourcesHref,
  sourcesSummary,
} from "../../sources/sources.metrics.js";
import type { SourceKind } from "../../sources/sources.types.js";
import type { DashboardWidgetProps } from "../dashboard.types.js";
import { WidgetEmpty, WidgetRow, WidgetRows, WidgetShell } from "./WidgetShell.js";

/* Ingresos fijos y Deudas son el mismo widget, como sus páginas: las cifras y
   las palabras salen de sources.metrics y sources.copy. */
function SourcesWidget({
  kind,
  dashboard: { incomes, debts, filters },
}: DashboardWidgetProps & { kind: SourceKind }) {
  const copy = sourcesCopy[kind];
  const income = kind === "income";
  const items = income ? incomes : debts;
  const month = filters.month;
  const shell = {
    id: income ? "ingresos" : "deudas",
    title: copy.shelf,
    to: copy.path,
    door: income ? "Ver ingresos" : "Ver deudas",
  };
  if (!items.length)
    return (
      <WidgetShell {...shell}>
        <WidgetEmpty>
          {income
            ? "Aún no tienes ingresos fijos."
            : "Aún no tienes deudas apuntadas."}
        </WidgetEmpty>
      </WidgetShell>
    );

  const summary = sourcesSummary(kind, items, income ? debts : incomes, month);
  const stat = (label: string) => summary.stats.find((entry) => entry.label === label)!;
  const first = summary.stats[0];
  // Los que cuentan este mes, y delante los que esperan su cobro o su cuota.
  const waiting = { pend: 0, todo: 1 } as Record<string, number>;
  const rows = items
    .filter(matchesStatus("a", month))
    .map((item) => ({ item, card: sourceCard(item, month) }))
    .sort((a, b) => (waiting[a.card.state] ?? 2) - (waiting[b.card.state] ?? 2));
  const toCollect = income ? stat("Por cobrar este mes").value : "";
  const freeIn = income ? "" : stat("Libre de deudas en").value;
  return (
    <WidgetShell
      {...shell}
      label={copy.total}
      big={summary.total}
      line={
        income
          ? toCollect === eur(0)
            ? `Todo cobrado en ${monthName(month)}`
            : `${toCollect} por cobrar este mes`
          : freeIn === "—"
            ? "Sin fecha de fin"
            : `Libre de deudas en ${freeIn}`
      }
      stats={[first, stat(income ? "Tras tus cuotas" : "De tus ingresos fijos")]}
    >
      <WidgetRows items={rows}>
        {({ item, card }) => (
          <WidgetRow
            key={item.id}
            to={sourcesHref(copy.path, { status: "all", selected: item.id })}
            mark={
              <LevelOrb
                percent={card.fill}
                label={`${item.name}: ${card.status}`}
                size={40}
                tone={card.tone}
                dashed={card.dashed}
              />
            }
            name={item.name}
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
