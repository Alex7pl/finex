import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { SearchSelect } from "./SearchSelect.js";

const options = [
  { value: "a", label: "Supermercado" },
  { value: "b", label: "Nómina" },
];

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
