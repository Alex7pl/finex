import assert from "node:assert/strict";
import test from "node:test";
import { formatMoney } from "@finex/shared/money.js";

test("amounts are grouped as Spanish does, without relying on the engine's locale data", () => {
  for (const whole of [0n, 7n, 999n, 1234n, 9999n, 10000n, 123456n, 1234567n, 9876543210n]) {
    const expected = `${whole.toLocaleString("es-ES")},05 €`;
    assert.equal(formatMoney(`${whole}.05`), expected);
    assert.equal(formatMoney(`-${whole}.05`), `−${expected}`);
  }
});
