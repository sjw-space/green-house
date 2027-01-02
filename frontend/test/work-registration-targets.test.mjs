import assert from "node:assert/strict";
import test from "node:test";
import { getIncludedTargets } from "../src/features/work-record/model/registration/targetSelection.ts";

const preview = {
  targets: [
    { orchidGroupId: 11 },
    { orchidGroupId: 12 },
    { orchidGroupId: 13 },
  ],
};

test("targets that were unchecked are left out", () => {
  assert.deepEqual(getIncludedTargets(preview, new Set([12])), [
    { orchidGroupId: 11 },
    { orchidGroupId: 13 },
  ]);
});

test("targets stay empty when every one is unchecked or none is loaded", () => {
  assert.deepEqual(getIncludedTargets(preview, new Set([11, 12, 13])), []);
  assert.deepEqual(getIncludedTargets(null, new Set()), []);
});
