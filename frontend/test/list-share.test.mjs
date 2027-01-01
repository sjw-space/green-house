import assert from "node:assert/strict";
import test from "node:test";
import { clampListShare, parseListShare } from "../src/shared/lib/listShare.ts";

test("neither the list nor the detail gets narrower than 22rem", () => {
  assert.equal(clampListShare(600, 1200, 16), 50);
  assert.equal(clampListShare(100, 1000, 16), 35.2);
  assert.equal(clampListShare(900, 1000, 16), 64.8);
  assert.equal(clampListShare(100, 1000, 20), 44);
});

test("a stored width that makes no sense is ignored", () => {
  assert.equal(parseListShare("43.5"), 43.5);
  for (const raw of [null, "", "abc", "0", "-5", "100", "NaN"])
    assert.equal(parseListShare(raw), null);
});
