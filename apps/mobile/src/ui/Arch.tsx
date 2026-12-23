import { fallbackAccountColor } from "@finex/shared/accounts/accounts.form.js";
import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { Icon } from "./Icon";
import { color as palette } from "./theme";

interface ArchProps {
  /** Without one, the same stone the web uses. */
  color?: string | null;
  width?: number;
  height?: number;
  /** Only its outline, in this colour. */
  line?: string | null;
}

/** The mark of an account, a category or a colour. */
export const Arch = ({ color, width = 12, height = 16, line }: ArchProps) => (
  <View
    style={{
      width,
      height,
      borderTopLeftRadius: width / 2,
      borderTopRightRadius: width / 2,
      backgroundColor: line === undefined ? (color ?? fallbackAccountColor) : "transparent",
      borderWidth: line === undefined ? 0 : 1,
      borderColor: line ?? fallbackAccountColor,
    }}
  />
);

/** The dashed arch that offers to add one more. */
export function AddArch({ width = 30, height = 40, icon = 16 }: { width?: number; height?: number; icon?: number }) {
  const r = (width - 1) / 2;
  return (
    <View style={{ width, height, alignItems: "center", justifyContent: "center" }}>
      {/* iOS does not draw dashed borders around corners of different sizes. */}
      <Svg style={StyleSheet.absoluteFill}>
        <Path
          d={`M0.5 ${height - 0.5}V${r + 0.5}A${r} ${r} 0 0 1 ${width - 0.5} ${r + 0.5}V${height - 0.5}Z`}
          fill="none"
          stroke={palette.goldDeep}
          strokeDasharray="3 3"
        />
      </Svg>
      <Icon name="Plus" size={icon} color={palette.goldInk} />
    </View>
  );
}
