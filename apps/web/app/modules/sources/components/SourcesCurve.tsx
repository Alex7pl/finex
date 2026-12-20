import type { SourceCurve } from "../sources.metrics.js";

/* Lo que queda de una deuda mes a mes y su proyección hasta cero. El trazo va en
   SVG estirado; las etiquetas son HTML para que no se deformen. La figura entera
   se lee como una frase: lo que queda y lo que dice la nota. */
export function SourcesCurve({ curve }: { curve: SourceCurve }) {
  const round = (value: number) => Math.round(value * 100) / 100;
  const sx = (x: number) => round(((x - curve.x0) / (curve.x1 - curve.x0)) * 100);
  const sy = (y: number) => round(100 - (y / curve.top) * 100);
  const draw = (points: { x: number; y: number }[]) =>
    points.map((point, k) => `${k ? "L" : "M"}${sx(point.x)} ${sy(point.y)}`).join(" ");
  const line = draw(curve.solid);
  const now = curve.solid.at(-1)!;
  const stroke = { vectorEffect: "non-scaling-stroke" } as const;
  const projected = curve.alert ? "#a9502c" : "#24505a";
  return (
    <div className="flex flex-col gap-2.5">
      <ul className="flex flex-wrap gap-x-3.5 gap-y-1 text-xs text-ink-muted">
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="w-3.5 border-t-2 border-petrol" />
          Lo que queda
        </li>
        {curve.projection.length ? (
          <li className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="w-3.5 border-t-2 border-dashed"
              style={{ borderColor: projected }}
            />
            Previsión
          </li>
        ) : null}
        {curve.limitX === null ? null : (
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="h-3 border-l border-dashed border-terracotta" />
            {curve.limitLabel}
          </li>
        )}
      </ul>
      <div
        role="img"
        aria-label={`${curve.tip}. ${curve.note}`}
        className="relative mt-7 h-[230px] border-b border-stone-strong"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full overflow-visible"
        >
          <path d={`${line} V100 H0 Z`} fill="#24505a" opacity={0.18} />
          {curve.projection.length ? (
            <path
              d={draw(curve.projection)}
              fill="none"
              stroke={projected}
              strokeWidth={2}
              strokeDasharray="5 5"
              style={stroke}
            />
          ) : null}
          <path d={line} fill="none" stroke="#24505a" strokeWidth={2} strokeLinejoin="round" style={stroke} />
        </svg>
        <span className="absolute left-0 top-[10.7%] -translate-y-[120%] text-[11px] tabular-nums text-ink-muted">
          {curve.totalLabel}
        </span>
        <div
          aria-hidden="true"
          className="absolute inset-y-0 border-l border-ink/20"
          style={{ left: `${sx(curve.nowX)}%` }}
        />
        {curve.limitX === null ? null : (
          <div
            aria-hidden="true"
            className="absolute inset-y-0 border-l border-dashed border-terracotta"
            style={{ left: `${sx(curve.limitX)}%` }}
          />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+10px)] whitespace-nowrap bg-primary px-2.5 py-1.5 text-xs leading-snug text-ivory"
          style={{ left: `${Math.max(14, Math.min(86, sx(now.x)))}%`, top: `${sy(now.y)}%` }}
        >
          <span className="block font-mono text-[10px] uppercase tracking-[0.12em] text-gold">Hoy</span>
          {curve.tip}
        </div>
      </div>
      <div
        aria-hidden="true"
        className="flex justify-between font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted"
      >
        {curve.ticks.map((tick, index) => (
          <span key={index}>{tick}</span>
        ))}
      </div>
      <p className={`text-xs ${curve.alert ? "text-terracotta-deep" : "text-ink-muted"}`}>{curve.note}</p>
    </div>
  );
}
