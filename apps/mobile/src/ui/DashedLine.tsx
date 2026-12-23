import Svg, { Line } from "react-native-svg";

/** A dashed hairline as wide as its container: React Native only draws dashed borders on all four sides. */
export const DashedLine = ({ color, halo }: { color: string; /** A light line under it, to show over dark paint. */ halo?: boolean }) => (
  <Svg width="100%" height={2}>
    {halo ? <Line x1="0" x2="100%" y1={1.5} y2={1.5} stroke="rgba(255,253,249,0.75)" strokeDasharray="4 3" /> : null}
    <Line x1="0" x2="100%" y1={0.5} y2={0.5} stroke={color} strokeDasharray="4 3" />
  </Svg>
);
