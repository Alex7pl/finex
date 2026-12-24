import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { LevelOrb } from "@/components/art/Paint.js";

/** Un hilo del orbe a la fila que lleva el mismo `data-thread`. */
export interface Thread {
  key: string;
  value: number;
  color: string;
  /** `waiting`: creado y sin hacer. `rest`: dinero sin destino. */
  look?: "waiting" | "done" | "rest";
}
interface Measure {
  width: number;
  height: number;
  /** Centro y alto de cada fila. */
  rows: Record<string, [number, number]>;
}

const opacity = { waiting: 0.16, done: 0.85, rest: 0.45 };

/* Las filas de un reparto y, a su izquierda, el orbe del que sale un hilo hacia cada una,
   tan ancho como su dinero. En pantallas estrechas solo quedan las filas. */
export function PlannerFlow({
  threads,
  total,
  orb,
  title,
  note,
  children,
}: {
  threads: readonly Thread[];
  total: number;
  orb: { percent: number; tone: "gold" | "ember"; gold?: number };
  title: string;
  note: string;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [measure, setMeasure] = useState<Measure | null>(null);
  const keys = threads.map((thread) => thread.key).join(" ");
  useLayoutEffect(() => {
    const node = box.current!;
    const read = () => {
      const top = node.getBoundingClientRect().top;
      const rows = Object.fromEntries(
        [...node.querySelectorAll<HTMLElement>("[data-thread]")].map((row) => {
          const place = row.getBoundingClientRect();
          return [row.dataset.thread!, [Math.round(place.top - top + place.height / 2), Math.round(place.height)]];
        }),
      ) as Measure["rows"];
      setMeasure({ width: node.offsetLeft, height: node.offsetHeight, rows });
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(node);
    return () => observer.disconnect();
  }, [keys]);

  return (
    <div className="relative lg:grid lg:grid-cols-[minmax(0,.42fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,.52fr)_minmax(0,1fr)]">
      {measure?.width ? <Threads {...{ measure, threads, total, orb, title, note }} /> : null}
      <div ref={box} className="border-t border-stone-line lg:col-start-2 lg:min-h-60">
        {children}
      </div>
    </div>
  );
}

function Threads({
  measure: { width, height, rows },
  threads,
  total,
  orb,
  title,
  note,
}: {
  measure: Measure;
  threads: readonly Thread[];
  total: number;
  orb: { percent: number; tone: "gold" | "ember"; gold?: number };
  title: string;
  note: string;
}) {
  const wide = width > 300;
  const radius = wide ? 72 : 46;
  const x = Math.min(width * 0.4, radius * 1.55);
  const thickness = (radius * 1.7) / Math.max(total, threads.reduce((sum, thread) => sum + thread.value, 0), 1);
  const lines = threads.flatMap((thread) => {
    const row = rows[thread.key];
    const from = thread.value * thickness;
    return row && from > 0.2 ? [{ ...thread, y: row[0], from, to: Math.min(from, row[1] - 10) }] : [];
  });
  const sum = lines.reduce((all, line) => all + line.from, 0);
  const middle = sum ? lines.reduce((all, line) => all + line.from * line.y, 0) / sum : height / 2;
  const y = Math.max(radius + 24, Math.min(height - radius - 66, middle));
  const bend = (x + radius * 0.5 + width) / 2;
  let start = y - sum / 2;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <svg width={width} height={height} className="absolute left-0 top-0 overflow-visible">
        {lines.map((line) => {
          const [a, b, p, q] = [start, start + line.from, line.y - line.to / 2, line.y + line.to / 2];
          start = b;
          const center = (a + b) / 2;
          const waiting = line.look === "waiting";
          return (
            <g key={line.key}>
              <path
                d={`M${x} ${a}C${bend} ${a} ${bend} ${p} ${width} ${p}L${width} ${q}C${bend} ${q} ${bend} ${b} ${x} ${b}Z`}
                fill={line.color}
                opacity={line.look ? opacity[line.look] : 0.5}
              />
              {line.look === "rest" ? null : (
                <path
                  d={`M${x} ${center}C${bend} ${center} ${bend} ${line.y} ${width} ${line.y}`}
                  fill="none"
                  stroke={waiting ? line.color : "#fff1cf"}
                  strokeWidth={waiting ? 1.5 : 1}
                  strokeDasharray={waiting ? "4 5" : undefined}
                />
              )}
              <rect x={width} y={p} width={5} height={line.to} fill={line.color} />
            </g>
          );
        })}
        <circle cx={x} cy={y} r={radius * 1.6} fill="url(#paint-halo)" />
      </svg>
      <div className="absolute" style={{ left: x - radius * 1.12, top: y - radius * 1.12 }}>
        <LevelOrb {...orb} label={title} size={radius * 2.24} />
      </div>
      <p
        className="absolute w-40 -translate-x-1/2 text-center text-xs text-ink-muted [text-shadow:0_0_4px_#faf6ee,0_0_4px_#faf6ee]"
        style={{ left: x, top: y + radius + 8 }}
      >
        <strong className={`block font-serif font-medium leading-none tabular-nums text-ink ${wide ? "text-[30px]" : "text-2xl"}`}>
          {title}
        </strong>
        {note}
      </p>
    </div>
  );
}
