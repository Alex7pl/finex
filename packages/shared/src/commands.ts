import { Schema } from "effect";

/* What the forms do: read their fields, check them, call the API and say how it went. The web
   runs these commands in its server actions and the mobile app runs them on the phone; the only
   difference is how each one reaches the API. */

export interface SendOptions {
  method?: "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
}
/** Calls the API with the caller's credentials and decodes the answer. */
export type Send = <A, I>(
  path: string,
  schema: Schema.Schema<A, I>,
  options?: SendOptions,
) => Promise<A>;

/** The fields of a form: a `FormData` in the web, a `Map` in the app. */
export interface Fields {
  get(name: string): unknown;
}
export const text = (form: Fields, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
};
export const isUuid = Schema.is(Schema.UUID);

export type CommandResult =
  | {
      ok: true;
      message: string;
      /** The saved item, to leave it selected. */
      id?: string;
      /** A category that has just been created, to pick it in the form. */
      category?: { id: string; name: string };
    }
  | { ok: false; message: string; status: number };
export type Command = (send: Send, form: Fields, now: Date) => Promise<CommandResult>;

export const done = (
  message: string,
  extra: { id?: string; category?: { id: string; name: string } } = {},
): CommandResult => ({ ok: true, message, ...extra });
export const refuse = (message: string, status = 400): CommandResult => ({
  ok: false,
  message,
  status,
});

/** HTTP status of an API error; both clients carry it in `status`. */
export function errorStatus(error: unknown) {
  const status = (error as { status?: unknown } | null | undefined)?.status;
  return typeof status === "number" ? status : null;
}

/** A command with the API errors its form can explain, by status. Any other error is the caller's. */
export const command =
  (messages: Partial<Record<number, string>>, run: Command): Command =>
  async (send, form, now) => {
    try {
      return await run(send, form, now);
    } catch (error) {
      const status = errorStatus(error);
      const message = status === null ? undefined : messages[status];
      if (status === null || !message) throw error;
      return refuse(message, status);
    }
  };
