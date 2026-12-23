import { Text, type TextProps } from "react-native";
import { color as palette, font as fonts, type FontName } from "./theme";

export interface TxtProps extends TextProps {
  size?: number;
  color?: string;
  font?: FontName;
}

/** All the text of the app. Figures always line up; Cormorant defaults to old-style ones, hard to read. */
export function Txt({ size = 15, color = palette.ink, font = "sans", style, ...props }: TxtProps) {
  const serif = fonts[font].startsWith("Cormorant");
  return (
    <Text
      maxFontSizeMultiplier={1.3}
      {...props}
      style={[
        {
          fontFamily: fonts[font],
          fontSize: size,
          lineHeight: Math.round(size * (serif ? 1.14 : 1.42)),
          fontVariant: serif ? ["lining-nums", "tabular-nums"] : ["tabular-nums"],
          color,
        },
        style,
      ]}
    />
  );
}

/** Section title inside a screen or a sheet. */
export const Heading = (props: TxtProps) => (
  <Txt size={16} font="semibold" accessibilityRole="header" {...props} />
);
