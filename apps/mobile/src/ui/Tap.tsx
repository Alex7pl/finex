import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from "react-native";

export interface TapProps extends Omit<PressableProps, "style"> {
  style?: StyleProp<ViewStyle>;
}

/** Anything that can be pressed. */
export function Tap({ style, ...props }: TapProps) {
  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      style={({ pressed }) => [style, pressed && { opacity: 0.6 }]}
    />
  );
}
