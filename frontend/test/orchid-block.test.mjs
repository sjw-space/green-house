import assert from "node:assert/strict";
import test from "node:test";
import {
  countOrchidStatuses,
  formatOrchidSpec,
  orchidBlockLines,
} from "../src/entities/farm/orchidBlock.ts";

test("a block shows as many lines as its height holds", () => {
  assert.deepEqual(
    [12, 16, 43, 44, 67, 68, 87, 88, 400].map(orchidBlockLines),
    [0, 1, 1, 2, 2, 3, 3, 4, 4],
  );
});

test("the spec leaves out what is not known", () => {
  assert.equal(formatOrchidSpec({ ageYear: 3, potSize: '3.5"' }), '3년생 3.5"');
  assert.equal(formatOrchidSpec({ ageYear: null, potSize: '4"' }), '4"');
  assert.equal(formatOrchidSpec({ ageYear: null, potSize: null }), "");
});

test("statuses are counted by category, whatever they are called", () => {
  const groups = ["NORMAL", "WARNING", "ABNORMAL", "WARNING"].map(
    (statusCategory) => ({ statusCategory }),
  );
  assert.deepEqual(countOrchidStatuses(groups), { warning: 2, abnormal: 1 });
});
