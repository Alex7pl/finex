import { StyleSheet, TextInput, View } from "react-native";
import { Icon } from "./Icon";
import { color, font } from "./theme";

interface SearchFieldProps {
  autoFocus?: boolean;
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}

export const SearchField = ({ autoFocus, label, placeholder, value, onChange }: SearchFieldProps) => (
  <View>
    <TextInput
      autoFocus={autoFocus}
      accessibilityLabel={label}
      placeholder={placeholder}
      placeholderTextColor={color.placeholder}
      selectionColor={color.petrol}
      value={value}
      onChangeText={onChange}
      autoCorrect={false}
      returnKeyType="search"
      clearButtonMode="while-editing"
      maxFontSizeMultiplier={1.3}
      style={styles.input}
    />
    <View style={styles.icon} pointerEvents="none"><Icon name="MagnifyingGlass" color={color.inkMuted} /></View>
  </View>
);

const styles = StyleSheet.create({
  input: {
    height: 48,
    paddingLeft: 44,
    paddingRight: 14,
    borderWidth: 1,
    borderColor: color.fieldLine,
    backgroundColor: color.field,
    fontFamily: font.sans,
    fontSize: 16,
    color: color.ink,
  },
  icon: { position: "absolute", left: 14, top: 14 },
});
