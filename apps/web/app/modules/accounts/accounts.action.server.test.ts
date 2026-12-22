import assert from "node:assert/strict";
import test from "node:test";
import type { ServerHttpClient } from "@/libs/http.server.js";
import { ApiError } from "@/libs/api-error.js";
import { routeAction } from "@/libs/route-handler.server.js";
import {
  accountId,
  dashboardFixture,
  destinationId,
} from "../dashboard/dashboard.fixtures.test-support.js";
import { createAccountsApi, type AccountsApi } from "./accounts.api.server.js";
import { createAccountsAction } from "./accounts.action.server.js";

const account = dashboardFixture.accounts[0]!;
const transfer = dashboardFixture.transactions.items.find(
  (item) => item.is_internal_transfer,
)!;

const post = (fields: Record<string, string>, origin = "https://web.example.com") =>
  new Request("https://web.example.com/accounts", {
    method: "POST",
    headers: { origin, cookie: "session=incoming" },
    body: new URLSearchParams(fields),
  });

const unexpected = async (): Promise<never> => {
  throw new Error("Not expected");
};

function fakeApi(overrides: Partial<AccountsApi>): AccountsApi {
  return {
    load: unexpected,
    getAccount: unexpected,
    createAccount: unexpected,
    updateAccount: unexpected,
    createTransfer: unexpected,
    deleteAccount: unexpected,
    ...overrides,
  };
}

async function body(response: unknown) {
  const result = response as { data: unknown; init?: ResponseInit | null };
  return { data: result.data, status: result.init?.status ?? 200, init: result.init };
}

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

test("accounts BFF sends create, transfer and delete requests in the API format", async () => {
  const calls: { path: string; method?: string; body?: unknown }[] = [];
  const client = (async (path, options) => {
    calls.push({ path, method: options.method, body: options.body });
    if (options.method === "DELETE") return { data: true, headers: new Headers() };
    if (path === "/transactions") return { data: transfer, headers: new Headers() };
    return { data: account, headers: new Headers() };
  }) as ServerHttpClient;
  const api = createAccountsApi(client);
  const request = new Request("https://web.example.com/accounts");
  await api.createAccount(request, { name: "Viajes", color: "#24505a" });
  await api.createTransfer(request, {
    amount: "10.00",
    description: null,
    from_account_id: accountId,
    to_account_id: destinationId,
  });
  await api.deleteAccount(request, accountId);
  assert.deepEqual(calls, [
    { path: "/accounts", method: "POST", body: { name: "Viajes", color: "#24505a" } },
    {
      path: "/transactions",
      method: "POST",
      body: {
        type: "transfer",
        amount: "10.00",
        description: null,
        from_account_id: accountId,
        splits: [{ account_id: destinationId, amount: "10.00" }],
      },
    },
    { path: `/accounts/${accountId}`, method: "DELETE", body: undefined },
  ]);
  const invalid = (async () => ({ data: { id: "x" }, headers: new Headers() })) as ServerHttpClient;
  await assert.rejects(
    createAccountsApi(invalid).createAccount(request, { name: "Viajes", color: "#24505a" }),
    (error: unknown) => error instanceof ApiError && error.status === 502,
  );
});

test("create account validates name and palette color before calling the API", async () => {
  let created: unknown;
  const action = createAccountsAction(
    fakeApi({
      createAccount: async (_request, input) => {
        created = input;
        return {
          data: { ...account, name: input.name, color: input.color },
          headers: new Headers({ "set-cookie": "accessToken=new; Path=/" }),
        };
      },
    }),
  );
  const empty = await body(await action(post({ intent: "create-account", name: " ", color: "#24505a" })));
  assert.equal(empty.status, 400);
  const color = await body(await action(post({ intent: "create-account", name: "Viajes", color: "red" })));
  assert.deepEqual(color.data, { ok: false, intent: "create-account", message: "Elige uno de los colores." });
  assert.equal(created, undefined);
  const ok = await body(await action(post({ intent: "create-account", name: " Viajes ", color: "#b38a4e" })));
  assert.deepEqual(created, { name: "Viajes", color: "#b38a4e" });
  assert.deepEqual(ok.data, { ok: true, intent: "create-account", message: "Viajes creada." });
  assert.match(new Headers(ok.init?.headers).getSetCookie().join(), /accessToken=new/);
});

test("transfer checks accounts, amount and available balance, forwarding refreshed cookies", async () => {
  const sent = {} as { request?: Request; input?: unknown };
  const action = createAccountsAction(
    fakeApi({
      getAccount: async () => ({
        data: account,
        headers: new Headers({ "set-cookie": "accessToken=fresh; Path=/" }),
      }),
      createTransfer: async (request, input) => {
        Object.assign(sent, { request, input });
        return { data: transfer, headers: new Headers() };
      },
    }),
  );
  const base = { intent: "transfer", from_account_id: accountId, to_account_id: destinationId };
  const same = await body(await action(post({ ...base, to_account_id: accountId, amount: "10" })));
  assert.match(String((same.data as { message: string }).message), /distintas/);
  const zero = await body(await action(post({ ...base, amount: "0,00" })));
  assert.equal(zero.status, 400);
  const tooMuch = await body(await action(post({ ...base, amount: "150,26" })));
  assert.deepEqual(tooMuch.data, {
    ok: false,
    intent: "transfer",
    message: "No hay saldo suficiente en Mi cuenta real: tiene 150,25 €.",
  });
  assert.equal(sent.input, undefined);
  const ok = await body(await action(post({ ...base, amount: "100,5", description: " Ahorro " })));
  assert.deepEqual(sent.input, {
    amount: "100.50",
    description: "Ahorro",
    from_account_id: accountId,
    to_account_id: destinationId,
  });
  assert.match(sent.request?.headers.get("cookie") ?? "", /accessToken=fresh/);
  assert.equal((ok.data as { ok: boolean }).ok, true);
});

test("delete explains accounts in use and lets the route handle unexpected API errors", async () => {
  const fails = (status: number) =>
    createAccountsAction(
      fakeApi({
        deleteAccount: async () => {
          throw new ApiError(status, "Error");
        },
      }),
    );
  const fields = { intent: "delete-account", account_id: accountId, account_name: "Mi cuenta real" };
  const inUse = await body(await fails(409)(post(fields)));
  assert.equal(inUse.status, 409);
  assert.match((inUse.data as { message: string }).message, /movimientos/);
  await assert.rejects(fails(500)(post(fields)), (error: unknown) => error instanceof ApiError);
  const ok = await body(
    await createAccountsAction(fakeApi({ deleteAccount: async () => ({ headers: new Headers() }) }))(post(fields)),
  );
  assert.deepEqual(ok.data, { ok: true, intent: "delete-account", message: "Mi cuenta real eliminada." });
  await assert.rejects(
    routeAction(({ request }: { request: Request }) => createAccountsAction(fakeApi({}))(request))({
      request: post(fields, "https://evil.example.com"),
    }),
  );
});

test("editing an account sends its name and color, and keeps a color outside the palette", async () => {
  const sent: unknown[] = [];
  const action = createAccountsAction(
    fakeApi({
      updateAccount: async (_request, id, input) => {
        sent.push([id, input]);
        return { data: { ...account, ...input }, headers: new Headers() };
      },
    }),
  );
  const fields = { intent: "update-account", account_id: accountId, name: " Nómina ", color: "#b38a4e" };
  assert.deepEqual((await body(await action(post(fields)))).data, {
    ok: true, intent: "update-account", message: "Nómina actualizada.",
  });
  await action(post({ ...fields, color: "" }));
  assert.deepEqual(sent, [
    [accountId, { name: "Nómina", color: "#b38a4e" }],
    [accountId, { name: "Nómina" }],
  ]);
  for (const invalid of [{ name: "" }, { color: "#ffffff" }, { account_id: "nope" }])
    assert.equal((await body(await action(post({ ...fields, ...invalid })))).status, 400);
  assert.equal(sent.length, 2);
});
