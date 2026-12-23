import assert from "node:assert/strict";
import test from "node:test";
import { createAttempts } from "./attempts.js";

test("each key has its own attempts, and they come back with the next window or a success", () => {
  const attempts = createAttempts(2, 1000);
  assert.deepEqual([1, 2, 3].map(() => attempts.allow("a", 0)), [true, true, false]);
  assert.equal(attempts.allow("b", 0), true);
  assert.equal(attempts.allow("a", 999), false);
  assert.equal(attempts.allow("a", 1000), true);
  attempts.allow("a", 1000);
  attempts.forget("a");
  assert.equal(attempts.allow("a", 1000), true);
});
