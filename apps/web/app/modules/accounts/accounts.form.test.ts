import assert from "node:assert/strict";
import test from "node:test";
import { isAccountColor, parseAmountInput } from "./accounts.form.js";

test("amount input accepts Spanish and dotted decimals and returns API decimal text", () => {
  for (const [input, expected] of [
    ["250", "250.00"],
    ["250,5", "250.50"],
    ["1.250,50 €", "1250.50"],
    ["1250,50", "1250.50"],
    ["1250.5", "1250.50"],
    ["1.250", "1250.00"],
    ["12.345.678,90", "12345678.90"],
    ["0,01", "0.01"],
  ] as const)
    assert.equal(parseAmountInput(input), expected, input);
  for (const input of ["", "0", "0,00", "-5", "1,234", "abc", "1.25.0", "12345678901"])
    assert.equal(parseAmountInput(input), null, input);
});

test("account colors are limited to the palette", () => {
  assert.ok(isAccountColor("#24505a"));
  assert.ok(!isAccountColor("red"));
});
