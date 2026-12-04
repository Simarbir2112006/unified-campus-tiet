import { test } from "node:test";
import assert from "node:assert/strict";
import { nextSort, paginate, sortRows } from "./table-utils.js";

const cols = [{ key: "name" }, { key: "n" }];
const rows = [{ name: "b", n: 10 }, { name: "A", n: 2 }, { name: null, n: 1 }, { name: "c", n: null }];

test("sortRows: case-insensitive strings, numbers, nulls last both ways", () => {
  assert.deepEqual(sortRows(rows, cols, { key: "name", direction: "ascending" }).map((r) => r.name), ["A", "b", "c", null]);
  assert.deepEqual(sortRows(rows, cols, { key: "n", direction: "descending" }).map((r) => r.n), [10, 2, 1, null]);
  assert.equal(sortRows(rows, cols, null), rows);
});

test("paginate clamps the page and counts pages", () => {
  assert.deepEqual(paginate([1, 2, 3, 4, 5], 2, 2), { rows: [3, 4], pageCount: 3 });
  assert.deepEqual(paginate([1, 2, 3], 9, 2), { rows: [3], pageCount: 2 });
  assert.deepEqual(paginate([], 1, 2), { rows: [], pageCount: 1 });
});

test("nextSort cycles ascending, descending, off", () => {
  const a = nextSort(null, "name");
  const d = nextSort(a, "name");
  assert.deepEqual([a.direction, d.direction, nextSort(d, "name")], ["ascending", "descending", null]);
  assert.equal(nextSort(d, "n").direction, "ascending");
});
