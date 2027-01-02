import assert from "node:assert/strict";
import test from "node:test";
import {
  readTarget,
  targetKey,
  writeTarget,
} from "../src/features/farm-status/lib/farmStatusUrl.ts";

test("one place at a time, with the orchid group opened inside it", () => {
  const params = new URLSearchParams("view=x");
  writeTarget(params, { type: "HOUSE", id: 3, orchidGroupId: null });
  writeTarget(params, { type: "BED_ZONE", id: 12, orchidGroupId: 40 });
  assert.equal(params.toString(), "view=x&bedZoneId=12&orchidGroupId=40");
  assert.deepEqual(readTarget(params), {
    type: "BED_ZONE",
    id: 12,
    orchidGroupId: 40,
  });
  writeTarget(params, null);
  assert.equal(params.toString(), "view=x");
  assert.equal(readTarget(params), null);
});

test("a malformed id is not a target", () => {
  assert.equal(readTarget(new URLSearchParams("houseId=abc")), null);
  assert.equal(readTarget(new URLSearchParams("houseId=-2")), null);
  assert.equal(targetKey(null), null);
});
