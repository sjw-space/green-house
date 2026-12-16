import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_FONT_SCALE,
  MAX_FONT_SCALE,
  MIN_FONT_SCALE,
  readStoredFontScale,
} from "../src/features/settings/lib/fontScale.ts";

test("missing or blank stored font scale uses the default, not the minimum", () => {
  assert.equal(readStoredFontScale(null), DEFAULT_FONT_SCALE);
  assert.equal(readStoredFontScale(""), DEFAULT_FONT_SCALE);
  assert.equal(readStoredFontScale("abc"), DEFAULT_FONT_SCALE);
});

test("stored font scale is kept within the supported range", () => {
  assert.equal(readStoredFontScale("1.1"), 1.1);
  assert.equal(readStoredFontScale("0.5"), MIN_FONT_SCALE);
  assert.equal(readStoredFontScale("3"), MAX_FONT_SCALE);
});
