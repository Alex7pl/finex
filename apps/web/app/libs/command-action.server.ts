import type { Command, Send } from "@finex/shared/commands.js";
import { data } from "react-router";
import { Schema } from "effect";
import type { ActionData } from "./action-data.js";
import { ApiError } from "./api-error.js";
import { mergeResponseCookies, serverHttp, type ServerHttpClient } from "./http.server.js";

/* Acción de una página: el campo `intent` elige el comando compartido y aquí solo se pone
   lo que es de la web, las cookies. Las que renueva una llamada van a la siguiente y, al
   final, al navegador. */
export function commandAction(commands: Record<string, Command>, client: ServerHttpClient = serverHttp) {
  return async ({ request }: { request: Request }, now = new Date()) => {
    const form = await request.formData();
    const intent = form.get("intent");
    if (typeof intent !== "string" || !Object.hasOwn(commands, intent))
      throw new ApiError(400, "InvalidAction");

    const headers = new Headers();
    const keep = (source: Headers) => {
      for (const cookie of source.getSetCookie()) headers.append("set-cookie", cookie);
    };
    const send: Send = async (path, schema, options) => {
      const forwarded = new Headers(request.headers);
      const renewed = headers.getSetCookie();
      if (renewed.length)
        forwarded.set("cookie", mergeResponseCookies(request.headers.get("cookie") ?? "", renewed));
      const result = await client<unknown>(path, {
        ...options,
        request: new Request(request.url, { headers: forwarded }),
      }).catch((error: unknown) => {
        if (error instanceof ApiError) keep(error.headers);
        throw error;
      });
      keep(result.headers);
      try {
        return Schema.decodeUnknownSync(schema)(result.data);
      } catch {
        throw new ApiError(502, "InvalidApiResponse");
      }
    };

    try {
      const result = await commands[intent]!(send, form, now);
      if (result.ok) return data<ActionData>(result, { headers });
      const { status, ...reply } = result;
      // La página enseña lo que había al abrirla: si algo ya no existe, hay que recargarla.
      if (status === 404) reply.message += " Recarga la página.";
      return data<ActionData>(reply, { status, headers });
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      throw new ApiError(error.status, error.code, error.requestId, headers);
    }
  };
}
