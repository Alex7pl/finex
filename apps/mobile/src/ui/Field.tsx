import { useState, type Ref } from "react";
import { StyleSheet, TextInput, View, type TextInputInstance, type TextInputProps } from "react-native";
import { Icon } from "./Icon";
import { Tap } from "./Tap";
import { color, font } from "./theme";
import { Txt } from "./Txt";

interface FieldProps extends TextInputProps {
  label: string;
  /** Help under the field. */
  note?: string;
  /** Replaces the help and is read out as an alert. */
  error?: string | null;
  /** A password, with its button to show it. */
  secret?: boolean;
  /** An amount that leads its form. */
  large?: boolean;
  ref?: Ref<TextInputInstance>;
}

export function Field({ label, note, error, secret, large, style, ...props }: FieldProps) {
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);
  return (
    <View style={styles.root}>
      <Txt size={13} font="medium" color={color.inkSoft} style={{ marginBottom: 6 }}>{label}</Txt>
      {/* The halo is not on the input itself: on Android it would lose its padding. */}
      <View style={focused && styles.halo}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={color.placeholder}
          selectionColor={color.petrol}
          secureTextEntry={secret && !shown}
          maxFontSizeMultiplier={1.3}
          autoCorrect={!secret && props.autoCapitalize !== "none"}
          {...props}
          onFocus={(event) => { setFocused(true); props.onFocus?.(event); }}
          onBlur={(event) => { setFocused(false); props.onBlur?.(event); }}
          style={[styles.input, large && styles.large, secret && { paddingRight: 50 }, props.editable === false && styles.readOnly, focused && styles.focused, style]}
        />
        {secret ? (
          <Tap
            onPress={() => setShown(!shown)}
            accessibilityLabel={shown ? "Ocultar contraseña" : "Mostrar contraseña"}
            style={styles.eye}
          >
            <Icon name={shown ? "EyeSlash" : "Eye"} color={color.inkMuted} />
          </Tap>
        ) : null}
      </View>
      {error || note ? (
        <Txt
          size={12}
          color={error ? color.danger : color.inkMuted}
          accessibilityRole={error ? "alert" : undefined}
          style={{ marginTop: 6 }}
        >
          {error || note}
        </Txt>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { marginTop: 14 },
  input: {
    height: 48,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: color.fieldLine,
    backgroundColor: color.field,
    fontFamily: font.sans,
    fontSize: 16,
    fontVariant: ["lining-nums", "tabular-nums"],
    color: color.ink,
  },
  large: { height: 60, paddingVertical: 0, fontFamily: font.serif, fontSize: 30 },
  readOnly: { borderColor: color.cardLine, backgroundColor: color.ivory, color: color.inkSoft },
  focused: { borderColor: color.petrol },
  halo: { boxShadow: "0 0 0 3px rgba(36,80,90,0.15)" },
  eye: { position: "absolute", right: 0, top: 0, width: 48, height: 48, alignItems: "center", justifyContent: "center" },
});
