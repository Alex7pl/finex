import { Either, Schema } from "effect";
import { command, done, refuse, text } from "../commands.js";
import { UpdateUserProfileInput, UserProfile } from "./users.schema.js";

export const usersCommands = {
  "update-profile": command(
    {
      400: "Comprueba los datos. Para cambiar el correo, introduce tu contraseña actual.",
      401: "No se pudo guardar. Comprueba tu sesión y la contraseña actual.",
      409: "Ese nombre o correo ya está en uso.",
    },
    async (send, form) => {
      // La contraseña va tal cual: un espacio al final también cuenta.
      const current_password = form.get("current_password") || undefined;
      const input = Schema.decodeUnknownEither(UpdateUserProfileInput)({
        username: text(form, "username"),
        email: text(form, "email"),
        ...(current_password ? { current_password } : {}),
      });
      if (Either.isLeft(input)) return refuse("Revisa el nombre y el correo electrónico.");
      await send("/users/me", UserProfile, { method: "PATCH", body: input.right });
      return done("Perfil actualizado.");
    },
  ),
};
