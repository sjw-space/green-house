import assert from "node:assert/strict";
import test from "node:test";
import {
  clampCell,
  withEndCell,
  withStartCell,
} from "../src/entities/farm/model/cellRange.ts";

test("typing a start cell moves the end only when it would come first", () => {
  assert.deepEqual(withStartCell({ startCell: 1, endCell: 1 }, 5, 24), {
    startCell: 5,
    endCell: 5,
  });
  assert.deepEqual(withStartCell({ startCell: 1, endCell: 10 }, 5, 24), {
    startCell: 5,
    endCell: 10,
  });
});

test("typing an end cell moves the start only when it would come last", () => {
  assert.deepEqual(withEndCell({ startCell: 5, endCell: 5 }, 9, 24), {
    startCell: 5,
    endCell: 9,
  });
  assert.deepEqual(withEndCell({ startCell: 5, endCell: 9 }, 3, 24), {
    startCell: 3,
    endCell: 3,
  });
});

test("typed cells stay inside the bed", () => {
  assert.equal(clampCell(0, 24), 1);
  assert.equal(clampCell(99, 24), 24);
  assert.equal(clampCell(7.8, 24), 7);
  assert.equal(clampCell(Number.NaN, 24), 1);
});
