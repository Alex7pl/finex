import { planningChart } from "@finex/shared/charts.js";
import { eur, type PlanningDetail } from "@finex/shared/planning/planning.metrics.js";
import { useState } from "react";

const tones = {
  saving: { stroke: "#b38a4e", fill: "#ddbf8a", limit: "#7a5a2a" },
  spending: { stroke: "#24505a", fill: "#24505a", limit: "#a9502c" },
} as const;

/* Evolución acumulada frente a la meta o el límite. El trazo va en SVG estirado;
   los puntos y las etiquetas son HTML para que ni se deformen ni se pierdan al
   teclado: cada punto es un botón que dice su fecha y su importe. */
export function PlanningChart({
  detail,
  direction,
  seriesLabel,
  limitLabel,
}: {
  detail: PlanningDetail;
  direction: keyof typeof tones;
  seriesLabel: string;
  limitLabel: string;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const tone = tones[direction];
  const chart = planningChart(detail);
  const active = chart.points.length
    ? Math.min(picked ?? chart.points.length - 1, chart.points.length - 1)
    : -1;
  const tip = chart.points[active];
  const dashed = { vectorEffect: "non-scaling-stroke" } as const;

  return (
    <div className="flex flex-col gap-2.5">
      <ul className="flex flex-wrap gap-x-3.5 gap-y-1 text-xs text-ink-muted">
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="w-3.5 border-t-2" style={{ borderColor: tone.stroke }} />
          {seriesLabel}
        </li>
        {detail.forecast ? (
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="w-3.5 border-t-2 border-dashed" style={{ borderColor: tone.stroke }} />
            Previsión
          </li>
        ) : null}
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="w-3.5 border-t border-dashed" style={{ borderColor: tone.limit }} />
          {limitLabel}
        </li>
        {detail.ideal ? (
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="w-3.5 border-t border-dotted border-ink-muted" />
            Ritmo ideal
          </li>
        ) : null}
      </ul>
      <div className="relative mt-7 h-[230px] border-b border-stone-strong">
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full overflow-visible"
        >
          <path d={chart.area} fill={tone.fill} opacity={0.3} />
          {chart.ideal ? (
            <path d={chart.ideal} fill="none" stroke="#5e5a52" strokeDasharray="1 4" style={dashed} />
          ) : null}
          {chart.forecast ? (
            <path
              d={chart.forecast}
              fill="none"
              stroke={tone.stroke}
              strokeWidth={2}
              strokeDasharray="5 5"
              style={dashed}
            />
          ) : null}
          <path d={chart.line} fill="none" stroke={tone.stroke} strokeWidth={2} strokeLinejoin="round" style={dashed} />
        </svg>
        <div
          aria-hidden="true"
          className="absolute inset-x-0 border-t border-dashed"
          style={{ top: `${chart.limitY}%`, borderColor: tone.limit }}
        />
        <span
          className="absolute left-0 -translate-y-[120%] text-[11px] tabular-nums"
          style={{ top: `${chart.limitY}%`, color: tone.limit }}
        >
          {limitLabel} {eur(detail.limit)}
        </span>
        <div
          aria-hidden="true"
          className="absolute inset-y-0 border-l border-ink/20"
          style={{ left: `${chart.nowX}%` }}
        />
        {chart.points.map((point, index) => (
          <button
            key={point.x}
            type="button"
            aria-label={`${point.label}: ${point.text}`}
            onMouseEnter={() => setPicked(index)}
            onFocus={() => setPicked(index)}
            onClick={() => setPicked(index)}
            className="group absolute -ml-3 -mt-3 grid size-6 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-gold-deep"
            style={{ left: `${point.x}%`, top: `${point.y}%` }}
          >
            <span
              className="size-[7px] rounded-full border-[1.5px] transition-transform duration-300 group-hover:scale-[1.7] group-focus-visible:scale-[1.7] motion-reduce:transition-none"
              style={{
                borderColor: tone.stroke,
                backgroundColor: index === active ? tone.stroke : "#faf6ee",
              }}
            />
          </button>
        ))}
        {tip ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+14px)] whitespace-nowrap bg-primary px-2.5 py-1.5 text-xs leading-snug text-ivory"
            style={{
              left: `${Math.max(16, Math.min(84, tip.x))}%`,
              top: `${tip.y}%`,
            }}
          >
            <span className="block font-mono text-[10px] uppercase tracking-[0.12em] text-gold">
              {tip.label}
            </span>
            {tip.text}
          </div>
        ) : (
          <p className="absolute inset-0 grid place-items-center text-center text-[13px] text-ink-muted">
            Aún no hay movimientos. La curva empezará con el primero.
          </p>
        )}
      </div>
      <div
        aria-hidden="true"
        className="flex justify-between font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted"
      >
        {detail.ticks.map((tick, index) => (
          <span key={index}>{tick}</span>
        ))}
      </div>
    </div>
  );
}
