import Svg, { Path } from "react-native-svg";
import { color } from "./theme";

/** apps/web/public/brand/finex-symbol-on-light.svg and its dark version. */
export function FinexSymbol({ size, onDark }: { size: number; onDark?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessible={false}>
      <Path fill={onDark ? color.ivory : color.ink} d="M7 9.87L28.05 9.87L47.05 38.36Q45.68 40.57 44.23 43.01Q41.66 47.3 40.31 49.5Q39.03 51.57 37.11 55.03ZM46.18 68.64Q46.53 68 46.88 67.35Q50.7 60.23 52.64 57.09Q53.83 55.14 55.91 51.66L85.95 96.72L64.89 96.72L46.18 68.64Z" />
      <Path fill={onDark ? color.gold : color.goldDeep} d="M4.18 93.43Q15.53 92.8 24.08 83.44Q29.43 77.59 37.6 62.36Q41.58 54.97 43.67 51.57Q45.04 49.35 47.62 45.03Q55.89 31.17 60.91 25.36Q64.55 21.15 68.78 17.84C68.39 16.57 68.18 15.22 68.18 13.82C68.18 6.19 74.37 -0 82 -0C89.63 -0 95.82 6.19 95.82 13.82C95.82 21.45 89.63 27.63 82 27.63C78.16 27.63 74.69 26.07 72.18 23.54Q68.82 26.27 65.89 29.66Q61.25 35.04 53.26 48.4Q50.66 52.76 49.27 55.02Q47.28 58.26 43.4 65.48Q34.83 81.42 28.94 87.88Q18.57 99.22 4.55 100Z" />
    </Svg>
  );
}
