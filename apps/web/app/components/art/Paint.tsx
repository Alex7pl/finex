import { useId } from "react";

/* Recursos pictóricos compartidos por las escenas de El hilo: cielo, llanura,
   orbe de oro mate, nubes pintadas y texturas de pigmento. <PaintDefs /> se
   monta una vez por página; el resto de escenas lo referencia por id. */

const grey = { slope: 1.9, intercept: -0.45 };

function NeutralNoise({ frequency, octaves, seed, slope = grey.slope, intercept = grey.intercept }: { frequency: string; octaves: number; seed: number; slope?: number; intercept?: number }) {
  return (
    <>
      <feTurbulence type="fractalNoise" baseFrequency={frequency} numOctaves={octaves} seed={seed} stitchTiles="stitch" />
      <feColorMatrix type="saturate" values="0" />
      <feComponentTransfer>
        <feFuncR type="linear" slope={slope} intercept={intercept} />
        <feFuncG type="linear" slope={slope} intercept={intercept} />
        <feFuncB type="linear" slope={slope} intercept={intercept} />
        <feFuncA type="linear" slope={0} intercept={1} />
      </feComponentTransfer>
      <feComposite in2="SourceGraphic" operator="in" />
    </>
  );
}

export function PaintDefs() {
  return (
    <svg aria-hidden="true" width="0" height="0" className="absolute">
      <defs>
        <linearGradient id="paint-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0a151b" />
          <stop offset="0.38" stopColor="#15323b" />
          <stop offset="0.66" stopColor="#2f5157" />
          <stop offset="0.8" stopColor="#8c8269" />
          <stop offset="0.88" stopColor="#c9a47a" />
          <stop offset="1" stopColor="#c9a47a" />
        </linearGradient>
        <linearGradient id="paint-plain" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b8683b" />
          <stop offset="0.35" stopColor="#94482a" />
          <stop offset="1" stopColor="#4a2216" />
        </linearGradient>
        <linearGradient id="paint-wall" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#e3cfa9" />
          <stop offset="0.6" stopColor="#c9ae84" />
          <stop offset="1" stopColor="#9c8160" />
        </linearGradient>
        <radialGradient id="paint-orb" cx="34%" cy="28%" r="78%">
          <stop offset="0" stopColor="#f4e4be" />
          <stop offset="0.28" stopColor="#d7b67c" />
          <stop offset="0.62" stopColor="#8f6c40" />
          <stop offset="0.9" stopColor="#3a2b1c" />
          <stop offset="1" stopColor="#241a12" />
        </radialGradient>
        <radialGradient id="paint-ember" cx="34%" cy="28%" r="78%">
          <stop offset="0" stopColor="#e2a37c" />
          <stop offset="0.3" stopColor="#b8683b" />
          <stop offset="0.65" stopColor="#8f3e20" />
          <stop offset="1" stopColor="#4a2216" />
        </radialGradient>
        <radialGradient id="paint-tide" cx="34%" cy="28%" r="78%">
          <stop offset="0" stopColor="#a9c6c4" />
          <stop offset="0.3" stopColor="#4f7f86" />
          <stop offset="0.65" stopColor="#24505a" />
          <stop offset="1" stopColor="#0f2229" />
        </radialGradient>
        <radialGradient id="paint-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0.45" stopColor="#f4e4be" stopOpacity="0.3" />
          <stop offset="1" stopColor="#f4e4be" stopOpacity="0" />
        </radialGradient>
        <filter id="paint-cloud" x="-40%" y="-80%" width="180%" height="260%">
          <feTurbulence type="fractalNoise" baseFrequency="0.014 0.035" numOctaves={4} seed={9} result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale={24} xChannelSelector="R" yChannelSelector="G" result="d" />
          <feGaussianBlur in="d" stdDeviation="0.8" />
        </filter>
        <filter id="paint-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" result="g" />
          <feMerge>
            <feMergeNode in="g" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id="paint-grain" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <NeutralNoise frequency="0.82" octaves={3} seed={4} />
        </filter>
        <filter id="paint-mottle" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <NeutralNoise frequency="0.012 0.03" octaves={5} seed={5} slope={1.8} intercept={-0.4} />
        </filter>
        <filter id="paint-patina" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <NeutralNoise frequency="0.035" octaves={4} seed={14} slope={1.8} intercept={-0.4} />
        </filter>
      </defs>
    </svg>
  );
}

/* Capa de pigmento y grano encima de una escena: sutil, nunca ruido. */
export function PaintTexture({ width, height }: { width: number; height: number }) {
  return (
    <g aria-hidden="true">
      <rect width={width} height={height} fill="#808080" filter="url(#paint-mottle)" opacity={0.18} style={{ mixBlendMode: "soft-light" }} />
      <rect width={width} height={height} fill="#808080" filter="url(#paint-grain)" opacity={0.14} style={{ mixBlendMode: "overlay" }} />
    </g>
  );
}

/* Orbe de oro mate con halo y pátina. */
export function Orb({ cx, cy, r, halo = true }: { cx: number; cy: number; r: number; halo?: boolean }) {
  return (
    <g>
      {halo ? <circle cx={cx} cy={cy} r={r * 2.2} fill="url(#paint-halo)" /> : null}
      <circle cx={cx} cy={cy} r={r} fill="url(#paint-orb)" />
      <circle cx={cx} cy={cy} r={r} fill="#808080" filter="url(#paint-patina)" opacity={0.35} style={{ mixBlendMode: "soft-light" }} />
    </g>
  );
}

/* Figura diminuta de pie, con su sombra larga hacia la derecha. */
export function Figure({ x, y, color = "#1a120d", shadow = 100 }: { x: number; y: number; color?: string; shadow?: number }) {
  return (
    <g>
      <path d={`M${x} ${y} L${x + shadow} ${y + shadow * 0.12} L${x + shadow + 2} ${y + shadow * 0.12 - 4} L${x + 4} ${y - 2} Z`} fill="#2b140c" opacity={0.45} />
      <circle cx={x} cy={y - 26} r={4.2} fill={color} />
      <path d={`M${x - 5} ${y - 20} L${x + 5} ${y - 20} L${x + 7} ${y} L${x - 7} ${y} Z`} fill={color} />
    </g>
  );
}

/* El orbe de la portada como medida: se llena de oro hasta `percent`. Un objetivo
   sube con lo ahorrado; un presupuesto baja con lo que queda, en terracota cuando
   apura el límite, y `paceLevel` marca dónde debería ir hoy. `gold` es la parte de lo
   lleno que va en oro, por debajo del resto. */
export function LevelOrb({
  percent,
  label,
  size = 112,
  tone = "gold",
  paceLevel = null,
  dashed = false,
  gold,
}: {
  percent: number;
  label: string;
  size?: number;
  /** `tide` es el de las deudas: lo que queda por pagar. */
  tone?: "gold" | "ember" | "tide";
  paceLevel?: number | null;
  dashed?: boolean;
  gold?: number;
}) {
  const clipId = `level-orb-${useId().replace(/:/g, "")}`;
  const y = (value: number) => 106 - Math.max(0, Math.min(100, value));
  return (
    <svg
      role="img"
      aria-label={label}
      width={size}
      height={size}
      viewBox="0 0 112 112"
      className="shrink-0"
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="56" cy="56" r="50" />
        </clipPath>
      </defs>
      <circle cx="56" cy="56" r="50" fill="#e3d6bc" />
      <g clipPath={`url(#${clipId})`}>
        <g
          className="transition-transform duration-1000 ease-cinema motion-reduce:transition-none"
          style={{ transform: `translateY(${y(percent)}px)` }}
        >
          <rect width="112" height="112" fill={`url(#paint-${tone === "gold" ? "orb" : tone})`} />
          <rect
            width="112"
            height="112"
            fill="#808080"
            filter="url(#paint-patina)"
            opacity={0.3}
            style={{ mixBlendMode: "soft-light" }}
          />
          <rect y="-1" width="112" height="1.5" fill="#fff1cf" />
        </g>
        {gold === undefined ? null : (
          <rect
            width="112"
            height="112"
            fill="url(#paint-orb)"
            className="transition-transform duration-1000 ease-cinema motion-reduce:transition-none"
            style={{ transform: `translateY(${y(gold)}px)` }}
          />
        )}
        <PaintTexture width={112} height={112} />
        {paceLevel === null ? null : (
          <line
            x1="6"
            x2="106"
            y1={y(paceLevel)}
            y2={y(paceLevel)}
            stroke="#1b2226"
            strokeOpacity={0.6}
            strokeDasharray="2 3"
          />
        )}
      </g>
      <circle
        cx="56"
        cy="56"
        r="50"
        fill="none"
        stroke={dashed ? "#a9502c" : "#b38a4e"}
        strokeOpacity={dashed ? 0.9 : 0.6}
        strokeDasharray={dashed ? "3 3" : undefined}
      />
      <path
        d="M36 22 A40 40 0 0 1 70 14"
        fill="none"
        stroke="#ffffff"
        strokeOpacity={0.7}
        strokeWidth={1.5}
      />
    </svg>
  );
}
