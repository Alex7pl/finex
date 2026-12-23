import { accountColors, fallbackAccountColor, isAccountColor } from "@finex/shared/accounts/accounts.form.js";
import { StyleSheet, View } from "react-native";
import { Arch } from "./Arch";
import { Tap } from "./Tap";
import { color } from "./theme";
import { Txt } from "./Txt";

/** What the picker starts with: empty keeps a colour that is not in the palette. */
export const firstColor = (current: string | null | undefined) =>
  current === undefined ? accountColors[0].value : isAccountColor(current ?? "") ? current! : "";

interface ColorPickerProps {
  value: string;
  onChange: (value: string) => void;
  /** The colour it already has, when editing. */
  current?: string | null;
}

export function ColorPicker({ value, onChange, current }: ColorPickerProps) {
  const options = [...(firstColor(current) ? [] : [{ value: "", label: "Color actual" }]), ...accountColors];
  return (
    <View style={{ marginTop: 18 }}>
      <Txt size={13} font="medium" color={color.inkSoft} style={{ marginBottom: 8 }}>Color</Txt>
      <View style={styles.colors}>
        {options.map((option) => (
          <Tap
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityLabel={option.label}
            accessibilityState={{ selected: option.value === value }}
            style={[styles.option, option.value === value && { borderColor: color.ink }]}
          >
            <Arch color={option.value || (current ?? fallbackAccountColor)} width={40} height={50} />
          </Tap>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  colors: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  option: {
    width: 52,
    height: 62,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "transparent",
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
  },
});
