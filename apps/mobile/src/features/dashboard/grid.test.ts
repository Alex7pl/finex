import assert from "node:assert/strict";
import test from "node:test";
import { dropAt, pack, pitch, rowsOf } from "./grid";

const width = 350;
/** Widgets in lower case take half a row. */
const isHalf = (id: string) => id === id.toLowerCase();

test("two halves in a row share it and the third one starts another", () => {
  assert.deepEqual(rowsOf(["A", "b", "c", "d", "E", "f"], isHalf), [["A"], ["b", "c"], ["d"], ["E"], ["f"]]);
});

test("each tile has its place and the lonely halves leave a free one", () => {
  const { spots, free, height } = pack(["A", "b", "c", "d"], isHalf, width);
  assert.deepEqual(spots.get("A"), { x: 0, y: 0, width: 350 });
  assert.deepEqual(spots.get("b"), { x: 0, y: pitch, width: 170 });
  assert.deepEqual(spots.get("c"), { x: 180, y: pitch, width: 170 });
  assert.deepEqual(free, [{ x: 180, y: 2 * pitch, width: 170 }]);
  assert.equal(height, 3 * pitch);
});

test("a tile takes the place it is held over", () => {
  assert.deepEqual(dropAt(["A", "B", "C"], "A", { x: 0, y: 2 * pitch }, isHalf, width), ["B", "C", "A"]);
  assert.deepEqual(dropAt(["A", "b", "c"], "b", { x: 180, y: pitch }, isHalf, width), ["A", "c", "b"]);
  assert.deepEqual(dropAt(["A", "b", "c"], "c", { x: 0, y: 0 }, isHalf, width), ["c", "A", "b"]);
});

test("halfway between two places it stays where it was", () => {
  const order = ["A", "B"];
  assert.deepEqual(dropAt(order, "A", { x: 0, y: pitch / 2 + 5 }, isHalf, width), order);
  assert.deepEqual(dropAt(order, "A", { x: 0, y: pitch / 2 + 10 }, isHalf, width), ["B", "A"]);
});
