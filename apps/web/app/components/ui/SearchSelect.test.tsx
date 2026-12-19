import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { SearchSelect, searchOptions } from "./SearchSelect.js";

const options = [
  { value: "a", label: "Supermercado" },
  { value: "b", label: "Nómina" },
];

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

test("SearchSelect renders closed with the selected label and a form value", () => {
  const html = renderToStaticMarkup(
    <SearchSelect
      label="Categoría"
      name="category_id"
      options={options}
      value="b"
      onChange={() => {}}
    />,
  );
  assert.match(html, /<input type="hidden" name="category_id" value="b"\/>/);
  assert.match(html, /aria-expanded="false"/);
  assert.ok(html.includes("Nómina"));
  assert.ok(!html.includes("Supermercado"));
});
