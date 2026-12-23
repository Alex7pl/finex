import assert from "node:assert/strict";
import test from "node:test";
import { dashboardFixture } from "@finex/shared/dashboard/dashboard.fixtures.test-support.js";
import type { ServerHttpClient } from "@/libs/http.server.js";
import { createAccountsApi } from "./accounts.api.server.js";

const transfer = dashboardFixture.transactions.items.find(
  (item) => item.is_internal_transfer,
)!;

test("accounts BFF loads profile, accounts and the latest internal transfers with refreshed cookies", async () => {
  const paths: string[] = [];
  const request = new Request("https://web.example.com/accounts", {
    headers: { cookie: "refreshToken=old" },
  });
  const client = (async (path, options) => {
    paths.push(path);
    if (path === "/users/me")
      return {
        data: dashboardFixture.user,
        headers: new Headers({ "set-cookie": "accessToken=fresh; Path=/" }),
      };
    assert.match(options.request.headers.get("cookie") ?? "", /accessToken=fresh/);
    if (path === "/accounts")
      return { data: dashboardFixture.accounts, headers: new Headers() };
    return {
      data: { ...dashboardFixture.transactions, items: [transfer] },
      headers: new Headers(),
    };
  }) as ServerHttpClient;
  const result = await createAccountsApi(client).load(request);
  assert.deepEqual(paths.slice(0, 1), ["/users/me"]);
  assert.ok(
    paths.includes("/transactions?internalTransfer=true&limit=6&sortOrder=desc"),
  );
  assert.equal(result.data.accounts[0]?.name, "Mi cuenta real");
  assert.equal(result.data.transfers.length, 1);
  assert.match(result.headers.getSetCookie().join(), /accessToken=fresh/);
});
