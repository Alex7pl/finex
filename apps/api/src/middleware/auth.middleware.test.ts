import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import test from "node:test";
import { createApp } from "../app.js";
import { env } from "../config/env.js";
import { createAccessToken, createRefreshToken } from "../modules/auth/auth.tokens.js";

// The invalid ID answers 400 only once the request got past authentication and the origin check,
// and it stops there, before any database access.
test("a bearer token replaces cookies and the origin check, and never mixes with them", async () => {
  const server = createApp().listen(0, "127.0.0.1");
  try {
    await new Promise<void>((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });
    const { port } = server.address() as AddressInfo;
    const user_id = "00000000-0000-4000-8000-000000000001";
    const access = createAccessToken({ user_id, email: "user@example.com" });
    const refresh = createRefreshToken({ user_id, family_id: user_id });
    const cookie = `accessToken=${access}`;
    const origin = new URL(env.WEB_ORIGIN).origin;

    const cases: Array<[string, Record<string, string>, number]> = [
      ["bearer without origin", { authorization: `Bearer ${access}` }, 400],
      ["web cookie with origin", { cookie, origin }, 400],
      ["web cookie without origin", { cookie }, 401],
      ["web cookie from another site", { cookie, origin: "https://evil.example" }, 401],
      ["fake bearer on top of a valid cookie", { authorization: "Bearer fake", cookie }, 401],
      ["fake bearer on top of a valid web session", { authorization: "Bearer fake", cookie, origin }, 401],
      ["another scheme on top of a valid web session", { authorization: "Basic abc", cookie, origin }, 401],
      ["refresh token used as access token", { authorization: `Bearer ${refresh}` }, 401],
    ];
    for (const [name, headers, status] of cases) {
      const response = await fetch(`http://127.0.0.1:${port}/budgets/not-a-uuid`, { method: "DELETE", headers });
      assert.equal(response.status, status, name);
    }
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
});
