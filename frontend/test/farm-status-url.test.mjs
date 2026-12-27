import assert from "node:assert/strict";
import test from "node:test";
import {
  readColorMode,
  readLayoutMode,
  readTarget,
  targetKey,
  writeColorMode,
  writeLayoutMode,
  writeTarget,
} from "../src/features/farm-status/lib/farmStatusUrl.ts";

test("the default view leaves the URL alone and unknown values fall back to it", () => {
  const params = new URLSearchParams();
  writeLayoutMode(params, "NORMALIZED");
  writeColorMode(params, "STATUS");
  assert.equal(params.toString(), "");
  const unknown = new URLSearchParams("layout=x&color=");
  assert.equal(readLayoutMode(unknown), "NORMALIZED");
  assert.equal(readColorMode(unknown), "STATUS");
});

test("view settings survive a reload", () => {
  const params = new URLSearchParams();
  writeLayoutMode(params, "ACTUAL");
  writeColorMode(params, "AGE");
  assert.equal(readLayoutMode(params), "ACTUAL");
  assert.equal(readColorMode(params), "AGE");
});

test("one place at a time, with the orchid group opened inside it", () => {
  const params = new URLSearchParams("layout=actual");
  writeTarget(params, { type: "HOUSE", id: 3, orchidGroupId: null });
  writeTarget(params, { type: "BED_ZONE", id: 12, orchidGroupId: 40 });
  assert.equal(
    params.toString(),
    "layout=actual&bedZoneId=12&orchidGroupId=40",
  );
  assert.deepEqual(readTarget(params), {
    type: "BED_ZONE",
    id: 12,
    orchidGroupId: 40,
  });
  writeTarget(params, null);
  assert.equal(params.toString(), "layout=actual");
  assert.equal(readTarget(params), null);
});

test("a malformed id is not a target", () => {
  assert.equal(readTarget(new URLSearchParams("houseId=abc")), null);
  assert.equal(readTarget(new URLSearchParams("houseId=-2")), null);
  assert.equal(targetKey(null), null);
});
