import assert from "node:assert/strict";
import test from "node:test";
import type { MobileSession } from "@finex/shared/auth/auth.schema.js";
import { Schema } from "effect";
import { ApiError, createApi } from "./api-client";

const session = (n: number): MobileSession => ({ accessToken: `access-${n}`, refreshToken: `refresh-${n}` });

/** A server that only accepts the newest tokens, and the store the client writes to. */
function setup(initial: MobileSession | null, respond?: (path: string) => Response | undefined) {
  let stored = initial;
  let valid = 2;
  const calls: string[] = [];
  const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
  const unauthorized = () => json(401, { error: { code: "UnauthorizedError", requestId: "r" } });
  const api = createApi({
    apiUrl: "https://api.test",
    store: { get: () => stored, set: (next) => void (stored = next) },
    fetchImpl: (async (url: string, init: RequestInit) => {
      const path = url.replace("https://api.test", "");
      calls.push(path);
      await new Promise((resolve) => setTimeout(resolve, 1));
      const forced = respond?.(path);
      if (forced) return forced;
      if (path === "/auth/mobile/login") return json(200, session(valid));
      if (path === "/auth/mobile/logout") return json(200, { success: true });
      if (path === "/auth/mobile/refresh") {
        const { refreshToken } = JSON.parse(String(init.body));
        return refreshToken === `refresh-${valid - 1}` ? json(200, session(valid)) : unauthorized();
      }
      const token = (init.headers as Record<string, string>).authorization;
      return token === `Bearer access-${valid}` ? json(200, "ok") : unauthorized();
    }) as unknown as typeof fetch,
  });
  return { api, calls, stored: () => stored, expireAll: () => void (valid += 5) };
}

const count = (calls: string[], path: string) => calls.filter((call) => call === path).length;
const status = (expected: number) => (error: unknown) => error instanceof ApiError && error.status === expected;

test("requests that expire together share a single renewal and are retried", async () => {
  const { api, calls, stored } = setup(session(1));
  const results = await Promise.all(["/a", "/b", "/c"].map((path) => api.request(path, Schema.String)));
  assert.deepEqual(results, ["ok", "ok", "ok"]);
  assert.equal(count(calls, "/auth/mobile/refresh"), 1);
  assert.deepEqual(stored(), session(2));
});

test("a rejected renewal closes the session", async () => {
  const { api, calls, stored, expireAll } = setup(session(1));
  expireAll();
  await assert.rejects(api.request("/a", Schema.String), status(401));
  assert.equal(stored(), null);
  assert.equal(count(calls, "/a"), 1);
});

test("a renewal that fails for any other reason keeps the session", async () => {
  const { api, stored } = setup(session(1), (path) =>
    path === "/auth/mobile/refresh" ? new Response("down", { status: 503 }) : undefined);
  await assert.rejects(api.request("/a", Schema.String), status(503));
  assert.deepEqual(stored(), session(1));
});

test("logging out during a renewal does not bring the session back", async () => {
  const { api, stored } = setup(session(1), (path) => {
    if (path === "/auth/mobile/refresh") void api.logout();
    return undefined;
  });
  await assert.rejects(api.request("/a", Schema.String), status(401));
  assert.equal(stored(), null);
});

test("login stores the session and logout forgets it even without network", async () => {
  const { api, stored } = setup(null, (path) => {
    if (path === "/auth/mobile/logout") throw new TypeError("offline");
    return undefined;
  });
  await api.login({ email: " User@Test.dev ", password: "secret" });
  assert.deepEqual(stored(), session(2));
  await api.logout();
  assert.equal(stored(), null);
});
