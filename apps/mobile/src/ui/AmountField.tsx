import { StyleSheet, TextInput, View } from "react-native";
import { color as palette, font } from "./theme";
import { Txt } from "./Txt";

interface AmountFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  color?: string;
}

/** The amount a form is about. */
export const AmountField = ({ label, value, onChange, color = palette.ink }: AmountFieldProps) => (
  <View style={styles.root}>
    <Txt size={13} color={palette.inkMuted}>{label}</Txt>
    <TextInput
      accessibilityLabel={label}
      value={value}
      onChangeText={onChange}
      placeholder="0,00 €"
      placeholderTextColor={palette.placeholder}
      selectionColor={palette.petrol}
      keyboardType="decimal-pad"
      autoCorrect={false}
      maxFontSizeMultiplier={1}
      style={[styles.input, { color }]}
    />
  </View>
);

const styles = StyleSheet.create({
  root: { paddingTop: 18, paddingBottom: 4, alignItems: "center" },
  input: {
    alignSelf: "stretch",
    height: 68,
    // Android gives inputs one of its own, which cuts figures this tall.
    paddingVertical: 0,
    borderBottomWidth: 1,
    borderBottomColor: palette.goldDeep,
    textAlign: "center",
    fontFamily: font.serif,
    fontSize: 52,
    fontVariant: ["lining-nums", "tabular-nums"],
  },
});
