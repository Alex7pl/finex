import assert from "node:assert/strict";
import test from "node:test";
import { command, done, refuse, type Command } from "@finex/shared/commands.js";
import { Schema } from "effect";
import { ApiError } from "./api-error.js";
import { commandAction } from "./command-action.server.js";
import type { ServerHttpClient } from "./http.server.js";
import { routeAction } from "./route-handler.server.js";

const post = (intent: string, origin = "https://web.example.com") => ({
  request: new Request("https://web.example.com/accounts", {
    method: "POST",
    headers: { origin, cookie: "session=incoming" },
    body: new URLSearchParams({ intent, name: "Viajes" }),
  }),
});
const cookies = (init: ResponseInit | null | undefined) => new Headers(init?.headers).getSetCookie().join();
const renews = (cookie: string) => new Headers({ "set-cookie": `accessToken=${cookie}; Path=/` });

test("a command gets the form, forwards renewed cookies between calls and returns them", async () => {
  const seen: unknown[] = [];
  const client = (async (path, { request, method, body }) => {
    seen.push([path, method, body, request.headers.get("cookie")]);
    return { data: "ok", headers: path === "/one" ? renews("fresh") : new Headers() };
  }) as ServerHttpClient;
  const both: Command = async (send, form) => {
    await send("/one", Schema.String);
    await send("/two", Schema.String, { method: "POST", body: { name: form.get("name") } });
    return done("Hecho.", { id: "id" });
  };
  const result = await commandAction({ both }, client)(post("both"));
  assert.deepEqual(seen, [
    ["/one", undefined, undefined, "session=incoming"],
    ["/two", "POST", { name: "Viajes" }, "session=incoming; accessToken=fresh"],
  ]);
  assert.deepEqual(result.data, { ok: true, message: "Hecho.", id: "id" });
  assert.match(cookies(result.init), /accessToken=fresh/);
});

test("a refusal keeps its status and cookies, and what no longer exists asks to reload", async () => {
  const failing = (status: number) =>
    commandAction(
      { save: command({ 404: "Ya no existe.", 409: "Está en uso." }, async (send) => {
        await send("/one", Schema.String);
        return done("Hecho.");
      }) },
      (async () => {
        throw new ApiError(status, "private", "request", renews("refreshed"));
      }) as ServerHttpClient,
    )(post("save"));
  const used = await failing(409);
  assert.deepEqual([used.data, used.init?.status], [{ ok: false, message: "Está en uso." }, 409]);
  assert.match(cookies(used.init), /accessToken=refreshed/);
  assert.equal((await failing(404)).data.message, "Ya no existe. Recarga la página.");
  // The route handles the errors the form cannot explain, and still needs the cookies.
  for (const status of [401, 500])
    await assert.rejects(failing(status), (error: unknown) => {
      assert.ok(error instanceof ApiError && error.status === status);
      assert.match(error.headers.getSetCookie().join(), /accessToken=refreshed/);
      return true;
    });
});

test("unknown intents, answers outside the contract and other origins are rejected", async () => {
  const client = (async () => ({ data: { password: "private" }, headers: new Headers() })) as ServerHttpClient;
  let ran = 0;
  const action = commandAction(
    { save: async (send) => { ran++; await send("/one", Schema.String); return refuse("No."); } },
    client,
  );
  for (const intent of ["other", "toString"]) await assert.rejects(action(post(intent)), ApiError);
  assert.equal(ran, 0);
  await assert.rejects(action(post("save")), (error) => error instanceof ApiError && error.status === 502);
  await assert.rejects(routeAction(action)(post("save", "https://hostile.example")));
  assert.equal(ran, 1);
});
