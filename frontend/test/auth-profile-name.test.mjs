import assert from "node:assert/strict";
import test from "node:test";
import { profileNameToSave } from "../src/features/auth/lib/profileName.ts";

test("only a changed, non-empty name can be saved", () => {
  assert.equal(profileNameToSave("사용자 A", "사용자 A"), null);
  assert.equal(profileNameToSave("  사용자 A ", "사용자 A"), null);
  assert.equal(profileNameToSave("   ", "사용자 A"), null);
  assert.equal(profileNameToSave(" 새 이름 ", "사용자 A"), "새 이름");
});
