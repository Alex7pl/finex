import assert from "node:assert/strict";
import test from "node:test";
import { searchOptions } from "./search.js";

const options = [{ label: "Supermercado" }, { label: "Nómina" }];

test("searchOptions ignores case and accents and offers creating only without an exact match", () => {
  assert.deepEqual(searchOptions(options, ""), { matches: options, canCreate: false });
  assert.deepEqual(searchOptions(options, " NOMINA "), {
    matches: [options[1]],
    canCreate: false,
  });
  assert.deepEqual(searchOptions(options, "super"), {
    matches: [options[0]],
    canCreate: true,
  });
  assert.deepEqual(searchOptions(options, "Ocio"), { matches: [], canCreate: true });
});
