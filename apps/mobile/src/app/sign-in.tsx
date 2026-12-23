import { useRef, useState } from "react";
import {
  AccessibilityInfo,
  Keyboard,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputInstance,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "../api";
import { ApiError } from "../api-client";
import { FinexSymbol } from "../Symbol";
import { color, font } from "../theme";

function errorMessage(error: unknown) {
  const code = error instanceof ApiError ? error.code : "";
  if (code === "UserNotFound") return "El correo o la contraseña no son correctos.";
  if (code === "NetworkError") return "No hay conexión con FineX. Inténtalo de nuevo.";
  return "No hemos podido iniciar sesión. Inténtalo de nuevo.";
}

export default function SignIn() {
  const insets = useSafeAreaInsets();
  const passwordRef = useRef<TextInputInstance>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const disabled = pending || !email.trim() || !password;

  async function submit() {
    if (disabled) return;
    Keyboard.dismiss();
    setPending(true);
    setError(null);
    try {
      // On success the session guard in the root layout replaces this screen.
      await api.login(email, password);
    } catch (cause) {
      const message = errorMessage(cause);
      setError(message);
      AccessibilityInfo.announceForAccessibility(message);
      setPending(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 24 }]}
      >
        <FinexSymbol size={44} />
        <Text style={styles.eyebrow}>Bienvenido de nuevo</Text>
        <Text style={styles.title} accessibilityRole="header">Continúa donde lo dejaste</Text>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Text style={styles.label}>Correo electrónico</Text>
        <TextInput
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          accessibilityLabel="Correo electrónico"
          placeholder="tu@correo.com"
          placeholderTextColor={color.inkMuted}
          keyboardType="email-address"
          textContentType="username"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordRef.current?.focus()}
        />

        <Text style={styles.label}>Contraseña</Text>
        <TextInput
          ref={passwordRef}
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          accessibilityLabel="Contraseña"
          placeholder="Tu contraseña"
          placeholderTextColor={color.inkMuted}
          secureTextEntry
          textContentType="password"
          autoComplete="current-password"
          returnKeyType="go"
          onSubmitEditing={submit}
        />

        <Pressable
          onPress={submit}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityState={{ disabled, busy: pending }}
          style={({ pressed }) => [styles.button, (disabled || pressed) && styles.buttonDim]}
        >
          <Text style={styles.buttonText}>{pending ? "Entrando…" : "Iniciar sesión"}</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.background },
  content: { flexGrow: 1, paddingHorizontal: 24 },
  eyebrow: {
    marginTop: 20,
    fontFamily: font.mono,
    fontSize: 11,
    letterSpacing: 1.5,
    textTransform: "uppercase",
    color: color.goldInk,
  },
  title: { marginTop: 8, marginBottom: 28, fontFamily: font.serif, fontSize: 40, lineHeight: 42, color: color.ink },
  error: {
    marginBottom: 20,
    padding: 12,
    borderWidth: 1,
    borderColor: color.danger,
    borderRadius: 2,
    fontFamily: font.sans,
    fontSize: 15,
    lineHeight: 21,
    color: color.danger,
  },
  label: { marginBottom: 8, fontFamily: font.semibold, fontSize: 14, color: color.ink },
  input: {
    minHeight: 50,
    marginBottom: 20,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: 2,
    backgroundColor: color.surface,
    fontFamily: font.sans,
    fontSize: 16,
    color: color.ink,
  },
  button: {
    minHeight: 52,
    marginTop: 8,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 2,
    backgroundColor: color.primary,
  },
  buttonDim: { opacity: 0.6 },
  buttonText: { fontFamily: font.semibold, fontSize: 16, color: color.ivory },
});
