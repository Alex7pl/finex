import { LevelOrb } from "@/components/art/Paint.js";
import { planningCopy } from "../../planning/planning.copy.js";
import {
  isFlagged,
  planningCard,
  planningHref,
  planningSummary,
} from "../../planning/planning.metrics.js";
import type { PlanningDirection } from "../../planning/planning.types.js";
import { madridDate } from "../dashboard-period.js";
import type { DashboardWidgetProps } from "../dashboard.types.js";
import { WidgetEmpty, WidgetRow, WidgetRows, WidgetShell } from "./WidgetShell.js";

/* Presupuestos y Objetivos son el mismo widget, como sus páginas: las cifras y
   las palabras salen de planning.metrics y planning.copy. */
function PlanningWidget({
  direction,
  dashboard: { budgets, goals, now },
}: DashboardWidgetProps & { direction: PlanningDirection }) {
  const copy = planningCopy[direction];
  const spending = direction === "spending";
  const items = spending ? budgets : goals;
  const shell = {
    id: spending ? "presupuestos" : "objetivos",
    title: copy.shelf,
    to: copy.path,
    door: `Ver ${copy.many}`,
  };
  if (!items.length)
    return (
      <WidgetShell {...shell}>
        <WidgetEmpty>
          {spending
            ? "No tienes presupuestos definidos."
            : "Aún no tienes objetivos de ahorro."}
        </WidgetEmpty>
      </WidgetShell>
    );

  const summary = planningSummary(items);
  const flagged = items.filter(isFlagged).length;
  const today = madridDate(new Date(now));
  // Primero los que más han avanzado: el presupuesto más apurado, el objetivo más cerca.
  const sorted = [...items].sort((a, b) => b.progress_percent - a.progress_percent);
  return (
    <WidgetShell
      {...shell}
      label={copy.total}
      big={summary.total}
      line={
        spending
          ? flagged
            ? `${flagged} de ${items.length} en riesgo`
            : "Todos bajo control"
          : `${flagged} de ${items.length} completados`
      }
      alert={spending && flagged > 0}
      stats={spending ? summary.stats.slice(0, 2) : [summary.stats[1], summary.stats[0]]}
    >
      <WidgetRows items={sorted}>
        {(budget) => {
          const card = planningCard(budget, today);
          const name = budget.name ?? copy.fallbackName;
          return (
            <WidgetRow
              key={budget.id}
              to={planningHref(copy.path, { status: "all", selected: budget.id })}
              mark={
                <LevelOrb
                  percent={card.fill}
                  label={`${name}: ${card.line}`}
                  size={40}
                  tone={card.alert ? "ember" : "gold"}
                  paceLevel={card.paceLevel}
                  dashed={card.exceeded}
                />
              }
              name={name}
              line={spending ? card.status : card.line}
              tone={card.alert ? "alert" : "ok"}
              big={card.big}
              danger={card.exceeded}
              sub={card.sub}
            />
          );
        }}
      </WidgetRows>
    </WidgetShell>
  );
}

export const BudgetsWidget = (props: DashboardWidgetProps) => (
  <PlanningWidget direction="spending" {...props} />
);
export const GoalWidget = (props: DashboardWidgetProps) => (
  <PlanningWidget direction="saving" {...props} />
);
