import { useEffect } from "react";
import { AccessibilityInfo, StyleSheet, View } from "react-native";
import { color, gutter } from "./theme";
import { Txt } from "./Txt";

/** Something worth knowing before going on. */
export const Note = ({ children }: { children: string }) => (
  <View style={styles.note}>
    <Txt size={14} color={color.parchmentInk}>{children}</Txt>
  </View>
);

/** Why the form could not be saved. Shows nothing without a message. */
export function FormError({ children }: { children: string | null | undefined }) {
  useEffect(() => {
    if (children) AccessibilityInfo.announceForAccessibility(children);
  }, [children]);
  if (!children) return null;
  return (
    <View style={styles.error}>
      <Txt size={14} color={color.danger} accessibilityRole="alert">{children}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  note: {
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: color.parchmentLine,
    backgroundColor: color.parchment,
  },
  error: {
    marginHorizontal: gutter,
    marginBottom: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: color.dangerLine,
    backgroundColor: color.dangerSoft,
  },
});
