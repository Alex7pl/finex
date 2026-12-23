import assert from "node:assert/strict";
import test from "node:test";
import { dashboardFixture } from "@finex/shared/dashboard/dashboard.fixtures.test-support.js";
import {
  emergency,
  emergencyHistory,
  groceries,
  groceriesHistory,
  laptop,
  laptopHistory,
} from "@finex/shared/planning/planning.fixtures.test-support.js";
import type { ServerHttpClient } from "@/libs/http.server.js";
import { createPlanningApi } from "./planning.api.server.js";

const histories = [emergencyHistory, laptopHistory, groceriesHistory];

function fakeClient(paths: string[]) {
  return (async (path, options) => {
    paths.push(path);
    if (path === "/users/me")
      return {
        data: dashboardFixture.user,
        headers: new Headers({ "set-cookie": "accessToken=fresh; Path=/" }),
      };
    assert.match(options.request.headers.get("cookie") ?? "", /accessToken=fresh/);
    if (path === "/budgets")
      return { data: { items: [emergency, laptop, groceries], month: "2026-12" }, headers: new Headers() };
    if (path === "/accounts") return { data: dashboardFixture.accounts, headers: new Headers() };
    if (path === "/categories") return { data: [], headers: new Headers() };
    const history = /^\/budgets\/(.+)\/history$/.exec(path);
    if (history)
      return { data: histories.find((item) => item.id === history[1]), headers: new Headers() };
    return { data: { ...dashboardFixture.transactions, items: [] }, headers: new Headers() };
  }) as ServerHttpClient;
}

const load = async (url: string, direction: "saving" | "spending" = "saving") => {
  const paths: string[] = [];
  const result = await createPlanningApi(fakeClient(paths)).load(
    new Request(`https://web.example.com${url}`, { headers: { cookie: "refreshToken=old" } }),
    direction,
    new Date("2026-12-20T12:00:00Z"),
  );
  return { paths, ...result };
};

test("planning BFF loads one direction, the first card's history and its latest movements", async () => {
  const { paths, data, headers } = await load("/goals");
  assert.equal(paths[0], "/users/me");
  assert.deepEqual(data.items.map((item) => item.name), ["Fondo de emergencia", "Portátil nuevo"]);
  assert.equal(data.budgets.length, 3); // the movement dialog offers every budget and goal
  assert.equal(data.selected, emergency.id);
  assert.equal(data.history?.id, emergency.id);
  assert.equal(data.today, "2026-12-20");
  assert.ok(paths.includes(`/budgets/${emergency.id}/history`));
  assert.ok(paths.includes(`/transactions?budgetId=${emergency.id}&limit=5`));
  assert.match(headers.getSetCookie().join(), /accessToken=fresh/);

  const budgets = await load("/budgets", "spending");
  assert.deepEqual(budgets.data.items.map((item) => item.name), ["Supermercado"]);
  assert.equal(budgets.data.history?.granularity, "day");
});

test("planning BFF keeps the selection of the URL and falls back when it is not visible", async () => {
  assert.equal((await load(`/goals?selected=${laptop.id}`)).data.selected, laptop.id);
  // Hidden by the filter, belonging to the other page, or malformed: the first visible card.
  const filtered = await load(`/goals?status=b&selected=${emergency.id}`);
  assert.deepEqual([filtered.data.status, filtered.data.selected], ["b", laptop.id]);
  assert.equal((await load(`/goals?selected=${groceries.id}`)).data.selected, emergency.id);
  assert.equal((await load("/goals?selected=nope&status=zzz")).data.status, "all");
  // Midnight in Madrid is still the previous day in UTC.
  const late = await createPlanningApi(fakeClient([])).load(
    new Request("https://web.example.com/goals"),
    "saving",
    new Date("2026-12-31T23:30:00Z"),
  );
  assert.equal(late.data.today, "2027-01-01");
});

test("planning BFF with nothing to show asks for no history", async () => {
  const { paths, data } = await load("/budgets?status=b", "spending");
  assert.deepEqual([data.selected, data.history, data.movements.length], [null, null, 0]);
  assert.ok(!paths.some((path) => path.includes("/history")));
});
