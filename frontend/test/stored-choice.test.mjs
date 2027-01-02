import assert from "node:assert/strict";
import test from "node:test";
import { parseStoredChoice } from "../src/shared/lib/storedChoice.ts";

const choices = ["NORMALIZED", "ACTUAL"];

test("a stored choice is used again", () => {
  assert.equal(parseStoredChoice("ACTUAL", choices, "NORMALIZED"), "ACTUAL");
});

test("nothing stored, or a choice that is gone, is the fallback", () => {
  for (const text of [null, "", "actual", "GRID"])
    assert.equal(parseStoredChoice(text, choices, "NORMALIZED"), "NORMALIZED");
});
