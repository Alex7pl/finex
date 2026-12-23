import assert from "node:assert/strict";
import test from "node:test";
import { defaultFilters } from "@finex/shared/movements/movements.filters.js";
import { movementsHref, parseFilters } from "./movements.url.js";

const a = "00000000-0000-4000-8000-000000000010";
const b = "00000000-0000-4000-8000-000000000011";

test("filters survive a round trip through the address and ignore what they cannot read", () => {
  const filters = parseFilters(
    new URLSearchParams(
      `q=%20caf%C3%A9%20&period=year&sort=amount&kind=expense&account=${a}&account=${b}&account=${a}&account=nope` +
        `&budget=${a}&category=${b}&state=pending&min=10,5&max=1.250&page=3&movement=${a}`,
    ),
  );
  assert.deepEqual(filters, {
    q: "café", period: "year", sort: "amount", kind: "expense", accounts: [a, b], budget: a,
    category: b, state: "pending", min: "10.50", max: "1250.00", page: 3, movement: a,
  });
  assert.deepEqual(parseFilters(new URL(movementsHref(filters, { page: 3 }), "https://x").searchParams), filters);
  assert.deepEqual(
    parseFilters(new URLSearchParams("period=week&kind=all&state=x&budget=1&min=abc&page=0&sort=&q=")),
    defaultFilters,
  );
  assert.equal(movementsHref(defaultFilters), "/movements");
  // Changing a filter goes back to the first page.
  assert.equal(movementsHref(filters, { kind: null, movement: null }).includes("page="), false);
});
