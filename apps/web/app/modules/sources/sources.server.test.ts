import assert from "node:assert/strict";
import test from "node:test";
import type { ServerHttpClient } from "@/libs/http.server.js";
import { ApiError } from "@/libs/api-error.js";
import { dashboardFixture } from "../dashboard/dashboard.fixtures.test-support.js";
import { createSourcesAction } from "./sources.action.server.js";
import { createSourcesApi, type SourcesApi } from "./sources.api.server.js";
import {
  classes, debts, dividends, empty, incomes, mortgage, rent, salary, salaryHistory, sofa, source,
} from "./sources.fixtures.test-support.js";

function fakeClient(paths: string[]) {
  return (async (path, options) => {
    paths.push(path);
    if (path === "/users/me")
      return {
        data: dashboardFixture.user,
        headers: new Headers({ "set-cookie": "accessToken=fresh; Path=/" }),
      };
    assert.match(options.request.headers.get("cookie") ?? "", /accessToken=fresh/);
    if (path.startsWith("/incomes?")) return { data: { items: incomes }, headers: new Headers() };
    if (path.startsWith("/debts?")) return { data: { items: debts }, headers: new Headers() };
    if (path === "/accounts") return { data: dashboardFixture.accounts, headers: new Headers() };
    if (path === "/categories") return { data: [], headers: new Headers() };
    const history = /^\/(?:incomes|debts)\/(.+)\/history$/.exec(path);
    if (history)
      return {
        data: history[1] === salary.id ? salaryHistory : { id: history[1], points: [] },
        headers: new Headers(),
      };
    return { data: { ...dashboardFixture.transactions, items: [] }, headers: new Headers() };
  }) as ServerHttpClient;
}

const now = new Date("2026-12-20T12:00:00Z");
const load = async (url: string, kind: "income" | "debt") => {
  const paths: string[] = [];
  const result = await createSourcesApi(fakeClient(paths)).load(
    new Request(`https://web.example.com${url}`, { headers: { cookie: "refreshToken=old" } }),
    kind,
    now,
  );
  return { paths, ...result };
};

test("sources BFF loads one kind for the current month, the other for the cross figures, and the first card's detail", async () => {
  const { paths, data, headers } = await load("/incomes", "income");
  assert.equal(paths[0], "/users/me");
  assert.deepEqual(data.items.map((item) => item.kind), ["income", "income", "income", "income"]);
  assert.equal(data.others.length, debts.length);
  assert.deepEqual([data.selected, data.history?.points.length, data.today], [salary.id, 12, "2026-12-20"]);
  for (const path of ["/incomes?month=2026-12", "/debts?month=2026-12", `/incomes/${salary.id}/history`,
    `/transactions?incomeId=${salary.id}&limit=6`])
    assert.ok(paths.includes(path), path);
  assert.match(headers.getSetCookie().join(), /accessToken=fresh/);

  const page = await load(`/debts?selected=${mortgage.id}`, "debt");
  assert.deepEqual(page.data.items.map((item) => item.name), debts.map((item) => item.name));
  assert.equal(page.data.selected, mortgage.id);
  assert.ok(page.paths.includes(`/transactions?debtId=${mortgage.id}&limit=6`));
});

test("sources BFF keeps the filter and falls back when the selection is not visible", async () => {
  // Hidden by the filter, belonging to the other page, or malformed: the first visible card.
  const settled = await load(`/debts?status=b&selected=${mortgage.id}`, "debt");
  assert.deepEqual([settled.data.status, settled.data.selected, settled.data.items.length], ["b", sofa.id, 5]);
  assert.equal((await load(`/debts?selected=${salary.id}`, "debt")).data.selected, rent.id);
  assert.equal((await load("/incomes?selected=nope&status=zzz", "income")).data.status, "all");
  assert.equal((await load("/incomes?status=b", "income")).data.selected, classes.id);
});

const post = (fields: Record<string, string>) =>
  new Request("https://web.example.com/debts", {
    method: "POST",
    headers: { origin: "https://web.example.com" },
    body: new URLSearchParams(fields),
  });
const unexpected = async (): Promise<never> => {
  throw new Error("Not expected");
};
const fakeApi = (overrides: Partial<SourcesApi>): SourcesApi => ({
  load: unexpected, list: unexpected, save: unexpected, remove: unexpected, accrue: unexpected, ...overrides,
});
const reply = (response: unknown) => {
  const result = response as { data: { ok: boolean; message: string; id?: string }; init?: ResponseInit | null };
  return { ...result.data, status: result.init?.status ?? 200 };
};
const loan = {
  intent: "save-source", name: "Reforma", mode: "quotas", amount: "310", capital: "9000",
  interest_mode: "rate", rate: "6,5", time_limit: "2029-06-30", account_id: salary.account_id,
};

test("sources action creates, edits, pauses, deletes and registers through the API", async () => {
  const sent: unknown[] = [];
  const action = createSourcesAction("debt", fakeApi({
    save: async (_request, kind, body, id) => {
      sent.push([kind, body, id]);
      return { data: mortgage, headers: new Headers() };
    },
    remove: async (_request, _kind, id) => {
      sent.push(["remove", id]);
      return { headers: new Headers() };
    },
    accrue: async (_request, _kind, id, body) => {
      sent.push(["accrue", id, body]);
      return { data: dashboardFixture.transactions.items[0]!, headers: new Headers() };
    },
  }));
  const created = reply(await action(post(loan), now));
  assert.deepEqual([created.ok, created.id, created.message], [true, mortgage.id, "Hipoteca: guardada."]);
  assert.equal(reply(await action(post({ ...loan, source_id: mortgage.id, rate: "3" }), now)).ok, true);
  assert.equal(reply(await action(post({ intent: "toggle-source", source_id: mortgage.id, source_name: "Hipoteca", active: "false" }), now)).message, "Hipoteca, en pausa.");
  assert.match(reply(await action(post({ intent: "delete-source", source_id: mortgage.id, source_name: "Hipoteca" }), now)).message, /siguen en Movimientos/);
  assert.equal(reply(await action(post({ intent: "accrue", source_id: mortgage.id, amount: "742,30", account_id: salary.account_id, state: "Pending" }), now)).message, "Registrado como pendiente.");
  const body = {
    name: "Reforma", amount: "310.00", account_id: salary.account_id, category_id: null, capital: "9000.00",
    interests: null, time_limit: "2029-06-30T12:00:00.000Z", payment_type: "installments", interest_rate: "6.5",
  };
  assert.deepEqual(sent, [
    ["debt", { ...body, is_active: true }, undefined],
    ["debt", { ...body, interest_rate: "3" }, mortgage.id],
    ["debt", { is_active: false }, mortgage.id],
    ["remove", mortgage.id],
    ["accrue", mortgage.id, { amount: "742.30", splits: [{ account_id: salary.account_id, amount: "742.30", state: "Pending" }] }],
  ]);
});

test("sources action refuses bad input without calling the API and explains API errors", async () => {
  const quiet = createSourcesAction("debt", fakeApi({}));
  for (const [fields, expected] of [
    [{ ...loan, capital: "10000", rate: "6", amount: "50" }, /intereses del primer mes/],
    [{ ...loan, mode: "end", time_limit: "" }, /fecha futura/],
    [{ ...loan, source_id: "nope" }, /Ya no existe/],
    [{ intent: "delete-source", source_id: "nope" }, /Ya no existe/],
    [{ intent: "accrue", source_id: mortgage.id, amount: "0", account_id: salary.account_id }, /mayor que cero/],
  ] as const) {
    const result = reply(await quiet(post(fields), now));
    assert.deepEqual([result.ok, result.status], [false, 400]);
    assert.match(result.message, expected);
  }
  await assert.rejects(quiet(post({ intent: "nope" }), now), (error) => error instanceof ApiError && error.status === 400);
  const failing = (status: number) => createSourcesAction("debt", fakeApi({
    accrue: async () => { throw new ApiError(status, "Error"); },
  }));
  const payment = { intent: "accrue", source_id: mortgage.id, amount: "400", account_id: salary.account_id };
  const refused = reply(await failing(400)(post(payment), now));
  assert.deepEqual([refused.ok, refused.status], [false, 400]);
  assert.match(refused.message, /no puede superar lo que queda/);
  await assert.rejects(failing(500)(post(payment), now));
});

test("whole month: registers as settled only what is active and not registered, and names what failed", async () => {
  const todo = source(50, "income", "Pensión", "500.00");
  const sent: unknown[] = [];
  const api = (refuse: string | null) => fakeApi({
    list: async (_request, _kind, month) => {
      assert.equal(month, "2026-12");
      return { data: { items: [salary, dividends, classes, todo] }, headers: new Headers() };
    },
    accrue: async (_request, _kind, id, body) => {
      if (id === refuse) throw new ApiError(400, "ValidationError");
      sent.push([id, body]);
      return { data: dashboardFixture.transactions.items[0]!, headers: new Headers() };
    },
  });
  const month = { intent: "accrue-month" };
  const all = reply(await createSourcesAction("income", api(null))(post(month), now));
  assert.deepEqual([all.ok, all.message], [true, "Mes registrado: 2."]);
  // The settled salary and the paused one are left as they were.
  assert.deepEqual(sent, [
    [dividends.id, { amount: "95.00", splits: [{ account_id: dividends.account_id, amount: "95.00", state: "Completed" }] }],
    [todo.id, { amount: "500.00", splits: [{ account_id: todo.account_id, amount: "500.00", state: "Completed" }] }],
  ]);
  const partial = reply(await createSourcesAction("income", api(dividends.id))(post(month), now));
  assert.deepEqual([partial.ok, partial.message], [false, "Registrados 1. No se pudo registrar: Dividendos."]);
  assert.equal(empty(salary).points.length, 0);
});
