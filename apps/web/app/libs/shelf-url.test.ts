import assert from "node:assert/strict";
import test from "node:test";
import { parseStatus, shelfHref } from "./shelf-url.js";

test("the address keeps the filter and the chosen card, and ignores what it cannot read", () => {
  assert.deepEqual(["a", "b", "x", null].map(parseStatus), ["a", "b", "all", "all"]);
  assert.equal(shelfHref("/goals", { status: "all" }), "/goals");
  assert.equal(shelfHref("/goals", { status: "b", selected: "id" }), "/goals?status=b&selected=id");
});
