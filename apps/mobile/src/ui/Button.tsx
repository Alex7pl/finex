import { StyleSheet } from "react-native";
import { Icon, type IconName } from "./Icon";
import { Tap, type TapProps } from "./Tap";
import { color } from "./theme";
import { Txt } from "./Txt";

const kinds = {
  primary: { background: color.primary, text: color.ivory, line: color.primary },
  secondary: { background: "transparent", text: color.ink, line: color.stoneStrong },
  danger: { background: color.danger, text: color.ivory, line: color.danger },
  quiet: { background: "transparent", text: color.petrol, line: "transparent" },
};

interface ButtonProps extends TapProps {
  /** Without a visible label, `accessibilityLabel` is what it does. */
  label?: string;
  icon?: IconName;
  kind?: keyof typeof kinds;
  /** Takes the free width of its row. */
  grow?: boolean;
  busy?: boolean;
}

export function Button({ label, icon, kind = "primary", grow, busy, disabled, style, ...props }: ButtonProps) {
  const look = kinds[kind];
  const off = disabled || busy;
  return (
    <Tap
      disabled={off}
      // Android would fade the border and the background apart, one over the other.
      needsOffscreenAlphaCompositing={off}
      accessibilityState={{ disabled: !!off, busy }}
      {...props}
      style={[
        styles.button,
        { backgroundColor: look.background, borderColor: look.line, opacity: off ? 0.45 : 1 },
        grow && { flexGrow: 1, flexShrink: 1 },
        style,
      ]}
    >
      {icon ? <Icon name={icon} color={look.text} /> : null}
      {label ? (
        <Txt font="medium" color={look.text} numberOfLines={1} style={{ flexShrink: 1 }}>
          {label}
        </Txt>
      ) : null}
    </Tap>
  );
}

const styles = StyleSheet.create({
  button: {
    minWidth: 48,
    minHeight: 48,
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
  },
});
