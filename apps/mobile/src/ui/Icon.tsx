import Svg, { Path } from "react-native-svg";
import { iconPaths } from "./icon-paths";
import { color as palette } from "./theme";

export type IconName = keyof typeof iconPaths;

/** Always decorative: whatever holds it says what it does. */
export function Icon({ name, size = 20, color = palette.ink }: { name: IconName; size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 256 256" accessible={false}>
      <Path d={iconPaths[name]} fill={color} />
    </Svg>
  );
}
