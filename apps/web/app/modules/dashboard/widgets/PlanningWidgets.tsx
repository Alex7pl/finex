import { planningWidget } from "@finex/shared/dashboard/dashboard.widgets.js";
import { planningCopy, type PlanningDirection } from "@finex/shared/planning/planning.copy.js";
import { LevelOrb } from "@/components/art/Paint.js";
import { shelfHref } from "@/libs/shelf-url.js";
import type { DashboardWidgetProps } from "../dashboard.types.js";
import { WidgetEmpty, WidgetRow, WidgetRows, WidgetShell } from "./WidgetShell.js";

/* Presupuestos y Objetivos son el mismo widget, como sus páginas. */
function PlanningWidget({
  direction,
  dashboard,
}: DashboardWidgetProps & { direction: PlanningDirection }) {
  const { path } = planningCopy[direction];
  const shell = { widget: direction === "spending" ? "budgets" : "goal", to: path } as const;
  const summary = planningWidget(direction, dashboard);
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
        {({ id, name, card, line }) => (
          <WidgetRow
            key={id}
            to={shelfHref(path, { status: "all", selected: id })}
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
            line={line}
            tone={card.alert ? "alert" : "ok"}
            big={card.big}
            danger={card.exceeded}
            sub={card.sub}
          />
        )}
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
