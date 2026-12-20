import { LevelOrb } from "@/components/art/Paint.js";

import type { DashboardWidgetProps } from "../dashboard.types.js";
import { formatMoney } from "../dashboard-money.js";

export function GoalWidget({ dashboard: { goals } }: DashboardWidgetProps) {
  return (
    <section
      id="objetivos"
      className="flex h-full min-h-[300px] flex-col gap-5 bg-parchment p-7"
      aria-labelledby="goal-title"
    >
      <h2 id="goal-title" className="text-[15px] font-semibold text-ink">
        Objetivos de ahorro
      </h2>
      {goals.length === 0 ? (
        <p className="my-auto text-sm text-ink-muted">
          Aún no tienes objetivos de ahorro.
        </p>
      ) : (
        goals.map((goal) => (
          <div
            key={goal.id}
            className="flex flex-col gap-4 border-b border-stone-line pb-5 last:border-0 last:pb-0"
          >
            <h3 className="text-sm font-semibold">{goal.name ?? "Objetivo"}</h3>
            <div className="flex items-center gap-5">
              <LevelOrb
                percent={goal.progress_percent}
                label={`${goal.name ?? "Objetivo"}: ${goal.progress_percent}% completado`}
              />
              <div className="flex min-w-0 flex-col gap-1">
                <strong className="font-serif text-[32px] lining-nums tabular-nums">
                  {formatMoney(goal.current)}
                </strong>
                <span className="text-xs text-ink-muted">
                  de {formatMoney(goal.limit)} · {goal.progress_percent}
                  %
                </span>
                <span className="text-xs font-medium text-petrol">
                  {Number(goal.remaining) === 0
                    ? "Objetivo completado"
                    : `Faltan ${formatMoney(goal.remaining)}`}
                </span>
              </div>
            </div>
          </div>
        ))
      )}
      <p className="mt-auto text-xs text-ink-muted">
        Progreso registrado de tus objetivos.
      </p>
    </section>
  );
}
