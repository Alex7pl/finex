import { usersCommands } from "@finex/shared/users/users.commands.js";
import { memberSince } from "@finex/shared/users/users.format.js";
import type { UserProfile } from "@finex/shared/users/users.schema.js";
import { useState } from "react";
import { api } from "@/data/api";
import { useCommand } from "@/data/query";
import { Button } from "@/ui/Button";
import { Field } from "@/ui/Field";
import { FormError } from "@/ui/Notice";
import { Sheet, useSheet } from "@/ui/sheets";

export function ProfileSheet({ user }: { user: UserProfile }) {
  const { close } = useSheet();
  const save = useCommand(usersCommands["update-profile"], close);
  const [values, setValues] = useState({ username: user.username, email: user.email, current_password: "" });
  const set = (next: Partial<typeof values>) => setValues((current) => ({ ...current, ...next }));
  return (
    <Sheet
      title="Tu perfil"
      eyebrow={memberSince(user.created_at)}
      footer={<Button grow label={save.pending ? "Guardando…" : "Guardar perfil"} busy={save.pending} onPress={() => save.run(values)} />}
    >
      <Field
        label="Nombre de usuario"
        value={values.username}
        onChangeText={(username) => set({ username })}
        maxLength={40}
        autoComplete="username"
        autoCorrect={false}
      />
      <Field
        label="Correo electrónico"
        value={values.email}
        onChangeText={(email) => set({ email })}
        maxLength={254}
        keyboardType="email-address"
        autoComplete="email"
        autoCapitalize="none"
      />
      <Field
        secret
        label="Contraseña actual"
        value={values.current_password}
        onChangeText={(current_password) => set({ current_password })}
        maxLength={1024}
        autoComplete="current-password"
        autoCapitalize="none"
        note="Necesaria solo si cambias el correo de acceso."
      />
      <FormError>{save.error}</FormError>
      <Button kind="quiet" icon="SignOut" label="Cerrar sesión" onPress={() => void api.logout()} style={{ marginTop: 22 }} />
    </Sheet>
  );
}
