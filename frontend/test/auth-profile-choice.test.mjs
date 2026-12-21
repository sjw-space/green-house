import assert from "node:assert/strict";
import test from "node:test";
import {
  profileToReuse,
  safeNextPath,
} from "../src/features/auth/lib/profileChoice.ts";

const profiles = [
  { id: "user-a", displayName: "A" },
  { id: "user-b", displayName: "B" },
];

test("reuses the profile this browser chose last", () => {
  assert.equal(profileToReuse(profiles, "user-b", false), "user-b");
});

test("asks when switching, when nothing is remembered or it was removed", () => {
  assert.equal(profileToReuse(profiles, "user-b", true), null);
  assert.equal(profileToReuse(profiles, null, false), null);
  assert.equal(profileToReuse(profiles, "user-c", false), null);
});

test("keeps the next path on this site", () => {
  assert.equal(
    safeNextPath("/sales/auction?lotId=1"),
    "/sales/auction?lotId=1",
  );
  assert.equal(safeNextPath("//evil.example"), "/");
  assert.equal(safeNextPath("https://evil.example"), "/");
  assert.equal(safeNextPath(null), "/");
});
