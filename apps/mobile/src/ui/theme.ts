import { Easing } from "react-native-reanimated";

/** "El hilo": the same palette as apps/web/app/app.css. */
export const color = {
  night: "#0d1a21",
  nightSoft: "#102229",
  petrol: "#24505a",
  petrolDeep: "#15313a",
  petrolSoft: "#e3ecea",
  ivory: "#f1e9da",
  surface: "#faf6ee",
  parchment: "#f1e7d3",
  parchmentLine: "#dcc9a4",
  parchmentInk: "#4a3a20",
  stoneLine: "#e6ddcc",
  stoneStrong: "#c9bda6",
  terracotta: "#a9502c",
  danger: "#8f3e20",
  dangerSoft: "#f3e3da",
  dangerLine: "#cf9a82",
  gold: "#ddbf8a",
  goldLight: "#f4e4be",
  goldDeep: "#b38a4e",
  goldInk: "#7a5a2a",
  canvas: "#f3ede1",
  background: "#f6f1e7",
  ink: "#1b2226",
  inkSoft: "#3f3b35",
  inkMuted: "#5e5a52",
  primary: "#13282f",
  border: "#d9cfbd",
  cardLine: "#d3c8b3",
  field: "#fffdf9",
  fieldLine: "#cfc3ae",
  placeholder: "#6f695d",
  /** Quiet text over night. */
  mist: "#b5bdb8",
};

/** Keys registered by useFonts in src/app/_layout.tsx. */
export const font = {
  sans: "Geist",
  medium: "GeistMedium",
  semibold: "GeistSemiBold",
  serif: "Cormorant",
  serifLight: "CormorantLight",
  serifMedium: "CormorantMedium",
  italic: "CormorantItalic",
  italicLight: "CormorantLightItalic",
};
export type FontName = keyof typeof font;

/** The two movements of the web: `fluid` answers a touch, `cinema` brings something in. */
export const fluid = Easing.bezier(0.22, 0.61, 0.36, 1);
export const cinema = Easing.bezier(0.16, 1, 0.3, 1);

/** Side margin of every screen and sheet. */
export const gutter = 20;
/** Smallest comfortable touch target. */
export const target = 44;
