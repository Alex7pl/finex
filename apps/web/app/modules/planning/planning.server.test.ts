import assert from "node:assert/strict";
import test from "node:test";
import type { ServerHttpClient } from "@/libs/http.server.js";
import { ApiError } from "@/libs/api-error.js";
import { routeAction } from "@/libs/route-handler.server.js";
import { dashboardFixture } from "../dashboard/dashboard.fixtures.test-support.js";
import { createPlanningAction } from "./planning.action.server.js";
import { createPlanningApi, type PlanningApi } from "./planning.api.server.js";
import {
  emergency,
  emergencyHistory,
  groceries,
  groceriesHistory,
  laptop,
  laptopHistory,
} from "./planning.fixtures.test-support.js";
import { parseCreateForm } from "./planning.form.js";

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

test("create form: a goal never resets, a budget needs a period", () => {
  const form = (fields: Record<string, string>) => {
    const data = new FormData();
    for (const [key, value] of Object.entries(fields)) data.set(key, value);
    return data;
  };
  assert.deepEqual(parseCreateForm("saving", form({ name: " Coche ", limit: "8.000", period: "monthly" })), {
    ok: true,
    body: { name: "Coche", direction: "saving", limit: "8000.00", period: null },
  });
  assert.deepEqual(parseCreateForm("spending", form({ name: "Ocio", limit: "120,5", period: "quarterly" })), {
    ok: true,
    body: { name: "Ocio", direction: "spending", limit: "120.50", period: "quarterly" },
  });
  for (const [direction, fields] of [
    ["saving", { name: "", limit: "10" }],
    ["saving", { name: "x".repeat(61), limit: "10" }],
    ["saving", { name: "Coche", limit: "0" }],
    ["saving", { name: "Coche", limit: "abc" }],
    ["spending", { name: "Ocio", limit: "10" }],
    ["spending", { name: "Ocio", limit: "10", period: "never" }],
  ] as const)
    assert.equal(parseCreateForm(direction, form(fields)).ok, false, JSON.stringify(fields));
});

const post = (fields: Record<string, string>, origin = "https://web.example.com") =>
  new Request("https://web.example.com/goals", {
    method: "POST",
    headers: { origin },
    body: new URLSearchParams(fields),
  });
const unexpected = async (): Promise<never> => {
  throw new Error("Not expected");
};
const fakeApi = (overrides: Partial<PlanningApi>): PlanningApi => ({
  load: unexpected,
  createBudget: unexpected,
  deleteBudget: unexpected,
  ...overrides,
});
const reply = (response: unknown) => {
  const result = response as { data: unknown; init?: ResponseInit | null };
  return { data: result.data, status: result.init?.status ?? 200 };
};

test("planning action creates and deletes through the API and returns the new id", async () => {
  const sent: unknown[] = [];
  const api = fakeApi({
    createBudget: async (_request, body) => {
      sent.push(body);
      return { data: { ...emergency, name: body.name }, headers: new Headers() };
    },
    deleteBudget: async (_request, id) => {
      sent.push(id);
      return { headers: new Headers() };
    },
  });
  const goals = createPlanningAction("saving", api);
  assert.deepEqual(reply(await goals(post({ intent: "create-budget", name: "Coche", limit: "8000" }))), {
    data: { ok: true, intent: "create-budget", message: "Coche creado.", id: emergency.id },
    status: 200,
  });
  assert.deepEqual(
    reply(await goals(post({ intent: "delete-budget", budget_id: laptop.id, budget_name: "Portátil nuevo" }))),
    { data: { ok: true, intent: "delete-budget", message: "Portátil nuevo eliminado." }, status: 200 },
  );
  assert.deepEqual(sent, [
    { name: "Coche", direction: "saving", limit: "8000.00", period: null },
    laptop.id,
  ]);
});

test("planning action refuses bad input without calling the API and explains API errors", async () => {
  const goals = createPlanningAction("saving", fakeApi({}));
  const budgets = createPlanningAction("spending", fakeApi({}));
  for (const response of [
    await goals(post({ intent: "create-budget", name: "Coche", limit: "0" })),
    await budgets(post({ intent: "create-budget", name: "Ocio", limit: "100" })),
    await goals(post({ intent: "delete-budget", budget_id: "nope" })),
  ]) {
    const result = reply(response);
    assert.equal(result.status, 400);
    assert.equal((result.data as { ok: boolean }).ok, false);
  }
  await assert.rejects(goals(post({ intent: "other" })), ApiError);

  const gone = createPlanningAction(
    "saving",
    fakeApi({
      deleteBudget: async () => {
        throw new ApiError(404, "BudgetNotFound", undefined, new Headers());
      },
    }),
  );
  assert.deepEqual(reply(await gone(post({ intent: "delete-budget", budget_id: laptop.id }))), {
    data: { ok: false, intent: "delete-budget", message: "Ya no existe. Recarga la página." },
    status: 404,
  });
  // The route wrapper rejects a cross-site post before the action runs.
  await assert.rejects(
    routeAction(({ request }: { request: Request }) => goals(request))({
      request: post({ intent: "create-budget", name: "Coche", limit: "10" }, "https://hostile.example"),
    }),
  );
});
