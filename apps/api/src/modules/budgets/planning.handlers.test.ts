import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import test from "node:test";
import express from "express";
import { Effect } from "effect";
import { UnauthorizedError } from "@finex/shared/errors.js";
import { env } from "@/config/env.js";
import { CurrentUser } from "@/runtime/request-context.js";
import type { runProtected } from "@/runtime/run-request.js";
import { errorMiddleware } from "@/middleware/error.middleware.js";
import { BudgetRepository, type BudgetSummary } from "./budgets.repository.js";
import { createBudgetRouter } from "./budgets.handlers.js";

const id = "00000000-0000-4000-8000-000000000001";
const user = { id, email: "user@example.com" };
test("planning HTTP mutation contracts, validation, missing resources and origin protection", async () => {
  const budget: BudgetSummary = {
    id,
    user_id: id,
    name: "Food",
    direction: "spending",
    limit_amount: "50.00",
    period: "monthly",
    period_anchor: "2026-01-01",
    net: "-10.00",
    pending_net: "-2.00",
    period_start: "2026-10-01",
    period_end: "2026-10-31",
    created_at: new Date(),
    updated_at: new Date(),
  };
  let exists = true;
  let calls = 0;
  const budgetRepository: typeof BudgetRepository.Service = {
    list: () => {
      calls++;
      return Effect.succeed(exists ? [budget] : []);
    },
    history: () =>
      Effect.succeed([
        { kind: "point", start: "2026-10-03", end: null, amount: "-10.00" },
        { kind: "previous", start: "2026-09-01", end: "2026-09-30", amount: "0" },
      ]),
    create: () => {
      calls++;
      return Effect.succeed(budget);
    },
    update: () => {
      calls++;
      return Effect.succeed(exists ? budget : null);
    },
    resetAll: () => {
      calls++;
      return Effect.succeed(3);
    },
    delete: () => {
      calls++;
      return Effect.succeed(exists);
    },
    ownsAccount: () => Effect.succeed(true),
  };
  const run = ((
    data: { user: typeof user | null },
    program: Effect.Effect<
      unknown,
      unknown,
      CurrentUser | BudgetRepository
    >,
  ) =>
    data.user
      ? program.pipe(
          Effect.provideService(CurrentUser, data.user),
          Effect.provideService(BudgetRepository, budgetRepository),
        )
      : Effect.fail(new UnauthorizedError())) as typeof runProtected;
  const app = express();
  app.use(express.json());
  app.use((_req, res, next) => {
    res.locals.requestId = "planning-test";
    res.locals.user = user;
    next();
  });
  app.use("/budgets", createBudgetRouter(run));
  app.use(errorMiddleware);
  const server = app.listen(0, "127.0.0.1");
  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const { port } = server.address() as AddressInfo;
    const request = async (
      path: string,
      method = "GET",
      body?: unknown,
      origin = env.WEB_ORIGIN,
    ) => {
      const response = await fetch(`http://127.0.0.1:${port}${path}`, {
        method,
        headers: { origin, "content-type": "application/json" },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      return {
        status: response.status,
        body: (await response.json()) as Record<string, any>,
      };
    };
    for (const [path, body] of [
      ["/budgets", { name: "Food", limit: "50", period: "monthly" }],
      ["/budgets", { name: "Trip", limit: "100", direction: "saving" }],
    ] as const) {
      const created = await request(path, "POST", body);
      assert.equal(created.status, 200);
      assert.equal(created.body.id, id);
      assert.equal(created.body.current, "10.00");
      assert.equal("user_id" in created.body, false);
      const updated = await request(`${path}/${id}`, "PATCH", {
        name: "Updated",
      });
      assert.equal(updated.status, 200);
      const deleted = await request(`${path}/${id}`, "DELETE");
      assert.deepEqual(deleted, { status: 200, body: { deleted: true } });
      const before = calls;
      assert.equal(
        (await request(path, "POST", body, "https://hostile.example")).status,
        401,
      );
      assert.equal(calls, before);
    }
    assert.deepEqual(await request("/budgets/reset", "POST"), { status: 200, body: { reset: 3 } });
    const history = await request(`/budgets/${id}/history?month=2026-10&periods=1`);
    assert.equal(history.status, 200);
    assert.deepEqual(history.body, {
      id,
      granularity: "day",
      period_start: "2026-10-01",
      period_end: "2026-10-31",
      points: [{ date: "2026-10-03", amount: "10.00" }],
      previous: [{ start: "2026-09-01", end: "2026-09-30", amount: "0.00" }],
    });
    for (const query of ["month=2026-13", "periods=25", "periods=-1", "unknown=1"])
      assert.equal(
        (await request(`/budgets/${id}/history?${query}`)).status,
        400,
        query,
      );
    const before = calls;
    assert.equal(
      (
        await request("/budgets", "POST", {
          name: "Food",
          limit: "1e3",
        })
      ).status,
      400,
    );
    assert.equal(calls, before);
    exists = false;
    // Someone else's budget and an unknown one look the same.
    assert.equal((await request(`/budgets/${id}/history`)).status, 404);
    for (const path of ["/budgets"])
      for (const method of ["GET", "PATCH", "DELETE"])
        assert.equal(
          (
            await request(
              `${path}/${id}`,
              method,
              method === "PATCH" ? { name: "Missing" } : undefined,
            )
          ).status,
          404,
        );
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
});
