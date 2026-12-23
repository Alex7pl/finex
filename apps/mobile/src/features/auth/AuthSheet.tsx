import {
  authErrors,
  hasErrors,
  passwordChecks,
  validateLogin,
  validateRegister,
  type FieldErrors,
  type RegisterField,
} from "@finex/shared/auth/auth.validation.js";
import { useRef, useState } from "react";
import { Keyboard, Linking, StyleSheet, View, type TextInputInstance } from "react-native";
import { api } from "@/data/api";
import { ApiError } from "@/data/api-client";
import { failure } from "@/data/query";
import { Button } from "@/ui/Button";
import { Field } from "@/ui/Field";
import { Icon } from "@/ui/Icon";
import { FormError } from "@/ui/Notice";
import { Sheet } from "@/ui/sheets";
import { Tap } from "@/ui/Tap";
import { color, target } from "@/ui/theme";
import { toast } from "@/ui/toasts";
import { Txt } from "@/ui/Txt";

const support = "soporte@finex.app";

function errorMessage(error: unknown, mode: "login" | "register") {
  const messages: Record<string, string> = authErrors[mode];
  return (error instanceof ApiError && messages[error.code]) || failure(error);
}

export function AuthSheet({ mode: initialMode }: { mode: "login" | "register" }) {
  const [mode, setMode] = useState(initialMode);
  const [values, setValues] = useState({ username: "", email: "", password: "", terms: false });
  const [errors, setErrors] = useState<FieldErrors<RegisterField>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const joining = mode === "register";
  const set = (next: Partial<typeof values>) => setValues((current) => ({ ...current, ...next }));

  async function submit() {
    Keyboard.dismiss();
    const found = joining ? validateRegister(values) : validateLogin(values);
    setErrors(found);
    setFormError(null);
    if (hasErrors(found)) return;
    setPending(true);
    try {
      // The root layout sees the new session, opens the app and closes this sheet.
      await (joining ? api.register(values) : api.login(values));
    } catch (error) {
      setFormError(errorMessage(error, mode));
      setPending(false);
    }
  }

  return (
    <Sheet
      title={joining ? "Crea tu cuenta" : "Inicia sesión"}
      footer={
        <View style={{ flex: 1 }}>
          <Button
            label={pending ? "Un momento…" : joining ? "Crear mi cuenta" : "Iniciar sesión"}
            onPress={submit}
            busy={pending}
          />
          <View style={styles.other}>
            <Txt size={14} color={color.inkMuted}>{joining ? "¿Ya tienes cuenta?" : "¿Todavía no tienes cuenta?"}</Txt>
            <Tap
              onPress={() => { setMode(joining ? "login" : "register"); setErrors({}); setFormError(null); }}
              style={styles.link}
            >
              <Txt size={14} font="medium" color={color.petrol}>{joining ? "Inicia sesión" : "Créala gratis"}</Txt>
            </Tap>
          </View>
        </View>
      }
    >
      <FormError>{formError}</FormError>
      {joining ? (
        <Field
          label="Nombre"
          value={values.username}
          onChangeText={(username) => set({ username })}
          error={errors.username}
          placeholder="Tu nombre"
          textContentType="name"
          autoComplete="name"
          autoCorrect={false}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => emailRef.current?.focus()}
        />
      ) : null}
      <Field
        ref={emailRef}
        label="Correo electrónico"
        value={values.email}
        onChangeText={(email) => set({ email })}
        error={errors.email}
        placeholder="tu@correo.com"
        keyboardType="email-address"
        textContentType="username"
        autoComplete="email"
        autoCapitalize="none"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <Field
        ref={passwordRef}
        secret
        label="Contraseña"
        value={values.password}
        onChangeText={(password) => set({ password })}
        error={errors.password}
        placeholder={joining ? "Crea una contraseña segura" : "Tu contraseña"}
        textContentType={joining ? "newPassword" : "password"}
        autoComplete={joining ? "new-password" : "current-password"}
        autoCapitalize="none"
        returnKeyType={joining ? "done" : "go"}
        onSubmitEditing={joining ? undefined : submit}
      />
      {joining ? (
        <>
          <View style={{ marginTop: 10 }}>
            {passwordChecks(values.password).map((check) => (
              <View key={check.label} accessible accessibilityState={{ checked: check.valid }} style={styles.check}>
                <View style={{ opacity: check.valid ? 1 : 0.35 }}>
                  <Icon name="Check" size={14} color={check.valid ? color.petrol : color.inkMuted} />
                </View>
                <Txt size={12} color={check.valid ? color.petrol : color.inkMuted}>{check.label}</Txt>
              </View>
            ))}
          </View>
          <Tap
            accessibilityRole="checkbox"
            accessibilityState={{ checked: values.terms }}
            onPress={() => set({ terms: !values.terms })}
            style={styles.terms}
          >
            <View style={[styles.box, values.terms && { backgroundColor: color.primary }]}>
              {values.terms ? <Icon name="Check" size={16} color={color.ivory} /> : null}
            </View>
            <Txt size={14} style={{ flex: 1 }}>Acepto los términos de uso y la política de privacidad de FineX.</Txt>
          </Tap>
          {errors.terms ? (
            <Txt size={12} color={color.danger} accessibilityRole="alert" style={{ marginTop: 4 }}>{errors.terms}</Txt>
          ) : null}
        </>
      ) : (
        <Button
          kind="quiet"
          label="¿Has olvidado tu contraseña?"
          accessibilityRole="link"
          onPress={() =>
            Linking.openURL(`mailto:${support}?subject=${encodeURIComponent("Recuperar contraseña")}`)
              .catch(() => toast(`Escríbenos a ${support} y te ayudamos.`, "info"))
          }
          style={{ marginTop: 6 }}
        />
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  other: { marginTop: 4, flexDirection: "row", alignItems: "center", justifyContent: "center" },
  link: { minHeight: target, paddingHorizontal: 6, justifyContent: "center" },
  check: { minHeight: 22, flexDirection: "row", alignItems: "center", gap: 8 },
  terms: { minHeight: target, marginTop: 12, flexDirection: "row", alignItems: "center", gap: 12 },
  box: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: color.primary,
    backgroundColor: color.field,
  },
});
