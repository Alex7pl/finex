import assert from "node:assert/strict";
import test from "node:test";
import { accountId, dashboardFixture } from "../dashboard/dashboard.fixtures.test-support.js";
import type { TransactionDetail } from "../transactions/transactions.schema.js";
import { balanceEffects, endpoints, movementRoute } from "./movements.format.js";

const transfer = dashboardFixture.transactions.items[0]!;
const main = { id: accountId, name: "Principal", color: "#24505a" };
const line = (state: "Pending" | "Completed", budget: TransactionDetail["splits"][number]["budget"] = null) =>
  ({ id: state, account: main, amount: "60.00", state, budget }) as const;
const detail = (changes: Partial<TransactionDetail>): TransactionDetail => ({
  ...transfer,
  effects: [],
  ...changes,
});
const food = { id: "food", name: "Comida", direction: "spending" } as const;

test("a transfer goes from its origin, an income from its source and an expense to its budget", () => {
  assert.equal(movementRoute(transfer).from[0]?.name, "Mi cuenta real");
  assert.equal(movementRoute({ ...transfer, from_account: null }).from[0]?.name, "Origen sin cuenta");
  const expense = detail({ type: "expense", kind: "expense", splits: [line("Completed", food), line("Pending", food)] });
  assert.deepEqual(movementRoute(expense).to, [{ name: "Comida" }]);
  assert.deepEqual(endpoints(expense).to, [{ key: "food", name: "Comida", sub: "Presupuesto" }]);
  const loose = detail({ type: "expense", kind: "expense", splits: [line("Completed")] });
  assert.deepEqual(endpoints(loose).to, [{ key: "expense", name: "Gasto", sub: "Sin presupuesto" }]);
  const income = detail({ type: "income", kind: "income", splits: [line("Completed")] });
  assert.equal(endpoints(income).from[0]?.sub, "Origen sin registrar");
  assert.equal(endpoints(income).to[0]?.name, "Principal");
});

test("the effect on each account shares one scale and says what is still waiting", () => {
  const [effect, quiet] = balanceEffects(
    detail({
      effects: [
        { account: main, before: "200.00", after: "140.00", pending: "0.00" },
        { account: main, before: "50.00", after: "50.00", pending: "60.00" },
      ],
    }),
  );
  assert.deepEqual(
    [effect?.changeText, effect?.beforeWidth, effect?.afterWidth, effect?.waiting],
    ["−60,00 €", 100, 70, null],
  );
  assert.equal(quiet?.changeText, "Sin cambios");
  assert.match(quiet!.waiting!, /^Quedan 60,00 € pendientes/);
});
