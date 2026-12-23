import assert from "node:assert/strict";
import test from "node:test";
import { failure, runner } from "../commands.fixtures.test-support.js";
import { dashboardFixture } from "../dashboard/dashboard.fixtures.test-support.js";
import { usersCommands } from "./users.commands.js";

const save = usersCommands["update-profile"];
const fields = { username: " Marta ", email: "marta@example.com", current_password: "" };

test("the profile is checked, sent without an empty password, and its errors are explained", async () => {
  const { calls, run } = runner(() => dashboardFixture.user);
  assert.deepEqual(await run(save, fields), { ok: true, message: "Perfil actualizado." });
  await run(save, { ...fields, current_password: " secreta " });
  assert.deepEqual(calls, [
    ["PATCH", "/users/me", { username: "Marta", email: "marta@example.com" }],
    ["PATCH", "/users/me", { username: "Marta", email: "marta@example.com", current_password: " secreta " }],
  ]);
  for (const invalid of [{ username: "M" }, { email: "nope" }])
    assert.equal((await run(save, { ...fields, ...invalid })).message, "Revisa el nombre y el correo electrónico.");
  assert.equal(calls.length, 2);
  for (const [status, message] of [[409, /ya está en uso/], [401, /contraseña actual/], [400, /introduce tu contraseña/]] as const) {
    const result = await runner(() => { throw failure(status); }).run(save, fields);
    assert.equal(!result.ok && result.status, status);
    assert.match(result.message, message);
  }
});
