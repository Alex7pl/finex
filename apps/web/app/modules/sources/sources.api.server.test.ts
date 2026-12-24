import assert from "node:assert/strict";
import test from "node:test";
import { dashboardFixture } from "@finex/shared/dashboard/dashboard.fixtures.test-support.js";
import {
  classes, debts, incomes, mortgage, rent, salary, salaryHistory, sofa,
} from "@finex/shared/sources/sources.fixtures.test-support.js";
import type { ServerHttpClient } from "@/libs/http.server.js";
import { createSourcesApi } from "./sources.api.server.js";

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
    if (path === "/budgets")
      return { data: { items: dashboardFixture.budgets, month: "2026-12" }, headers: new Headers() };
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
  assert.equal(data.budgets.length, dashboardFixture.budgets.length);
  assert.match(headers.getSetCookie().join(), /accessToken=fresh/);

  const page = await load(`/debts?selected=${mortgage.id}`, "debt");
  assert.deepEqual(page.data.items.map((item) => item.name), debts.map((item) => item.name));
  assert.equal(page.data.selected, mortgage.id);
  assert.ok(!page.paths.includes("/budgets"));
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
