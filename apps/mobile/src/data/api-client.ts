import { MobileSession } from "@finex/shared/auth/auth.schema.js";
import { HttpErrorResponse } from "@finex/shared/errors.js";
import { Option, Schema } from "effect";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
  }
}

/** `get` must return the same object until the next `set`: renewals compare it by identity. */
export interface SessionStore {
  get(): MobileSession | null;
  set(session: MobileSession | null): void;
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
}

export function createApi({
  apiUrl,
  store,
  fetchImpl = fetch,
}: {
  apiUrl: string;
  store: SessionStore;
  fetchImpl?: typeof fetch;
}) {
  let renewing: Promise<void> | null = null;

  async function send<A, I>(
    path: string,
    schema: Schema.Schema<A, I>,
    { method = "GET", body }: RequestOptions,
    accessToken?: string,
  ): Promise<A> {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers["content-type"] = "application/json";
    if (accessToken) headers.authorization = `Bearer ${accessToken}`;

    let response: Response;
    try {
      response = await fetchImpl(`${apiUrl}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError(0, "NetworkError");
    }

    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const failure = Schema.decodeUnknownOption(HttpErrorResponse)(payload);
      throw new ApiError(
        response.status,
        Option.isSome(failure) ? failure.value.error.code : "HttpError",
      );
    }
    try {
      return Schema.decodeUnknownSync(schema)(payload);
    } catch {
      throw new ApiError(502, "InvalidApiResponse");
    }
  }

  // A refresh token works once and reusing it closes the session, so concurrent requests share one
  // renewal. Only a 401 ends the session: without network it must survive.
  function renew(used: MobileSession): Promise<void> {
    if (store.get() !== used) return Promise.resolve();
    renewing ??= send("/auth/mobile/refresh", MobileSession, {
      method: "POST",
      body: { refreshToken: used.refreshToken },
    })
      .then(
        (next) => {
          if (store.get() === used) store.set(next);
        },
        (error: unknown) => {
          if (error instanceof ApiError && error.status === 401 && store.get() === used) store.set(null);
          throw error;
        },
      )
      .finally(() => {
        renewing = null;
      });
    return renewing;
  }

  return {
    async request<A, I>(path: string, schema: Schema.Schema<A, I>, options: RequestOptions = {}): Promise<A> {
      const session = store.get();
      if (!session) throw new ApiError(401, "UnauthorizedError");
      try {
        return await send(path, schema, options, session.accessToken);
      } catch (error) {
        if (!(error instanceof ApiError) || error.status !== 401) throw error;
        await renew(session);
        const renewed = store.get();
        if (!renewed) throw error;
        return send(path, schema, options, renewed.accessToken);
      }
    },

    async login({ email, password }: { email: string; password: string }): Promise<void> {
      store.set(await send("/auth/mobile/login", MobileSession, {
        method: "POST",
        body: { email: email.trim().toLowerCase(), password },
      }));
    },

    async register({ username, email, password }: { username: string; email: string; password: string }): Promise<void> {
      store.set(await send("/auth/mobile/register", MobileSession, {
        method: "POST",
        body: { username: username.trim(), email: email.trim().toLowerCase(), password },
      }));
    },

    async logout(): Promise<void> {
      const session = store.get();
      store.set(null);
      if (!session) return;
      // shortcut: offline, the server keeps the session until it expires; queue it if devices get shared.
      await send("/auth/mobile/logout", Schema.Unknown, {
        method: "POST",
        body: { refreshToken: session.refreshToken },
      }).catch(() => undefined);
    },
  };
}
