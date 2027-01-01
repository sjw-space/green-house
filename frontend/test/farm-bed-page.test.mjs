import assert from "node:assert/strict";
import test from "node:test";
import { bedPageStart } from "../src/entities/farm/model/bedPage.ts";

// House 1 has three beds, house 2 has seven.
const beds = [1, 1, 1, 2, 2, 2, 2, 2, 2, 2].map((houseId) => ({ houseId }));

test("a bed is shown on the page of its house that holds it", () => {
  assert.equal(bedPageStart(beds, 2, 3), 0);
  assert.equal(bedPageStart(beds, 3, 3), 3);
  assert.equal(bedPageStart(beds, 7, 3), 6);
  assert.equal(bedPageStart(beds, 9, 2), 9);
});

test("one bed at a time shows the bed itself", () => {
  for (const index of beds.keys())
    assert.equal(bedPageStart(beds, index, 1), index);
});
