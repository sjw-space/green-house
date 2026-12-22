import assert from "node:assert/strict";
import test from "node:test";
import { pageItems, pageSlots } from "../src/shared/lib/pageRange.ts";

test("counts the slots between the previous and next buttons", () => {
  // two-digit pages: (340 - 2 * 48 + 4) / 40
  assert.equal(pageSlots(340, 27), 6);
  assert.equal(pageSlots(421, 27), 8);
  // one-digit pages: (340 - 92) / 36
  assert.equal(pageSlots(340, 9), 6);
  // three-digit pages: (571 - 92) / 48
  assert.equal(pageSlots(571, 150), 9);
  assert.equal(pageSlots(0, 27), 1);
});

test("shows every page when they fit", () => {
  assert.deepEqual(pageItems(5, 2, 6), [0, 1, 2, 3, 4]);
});

test("fills the slots near the start and the end", () => {
  assert.deepEqual(pageItems(27, 0, 6), [0, 1, 2, 3, "gap-end", 26]);
  assert.deepEqual(pageItems(27, 2, 6), [0, 1, 2, 3, "gap-end", 26]);
  // the current page at the window's edge moves to the middle layout
  assert.deepEqual(pageItems(27, 3, 6), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(pageItems(27, 26, 6), [0, "gap-start", 23, 24, 25, 26]);
  assert.deepEqual(pageItems(27, 24, 6), [0, "gap-start", 23, 24, 25, 26]);
});

test("centres the window on the current page in the middle", () => {
  assert.deepEqual(pageItems(27, 12, 7), [
    0,
    "gap-start",
    11,
    12,
    13,
    "gap-end",
    26,
  ]);
  // narrow bar: only consecutive pages around the current one
  assert.deepEqual(pageItems(34, 2, 5), [0, 1, 2, 3, 4]);
  assert.deepEqual(pageItems(34, 4, 6), [2, 3, 4, 5, 6, 7]);
  assert.deepEqual(pageItems(34, 31, 5), [29, 30, 31, 32, 33]);
});

test("never uses more slots than given and always shows the current page", () => {
  for (const slots of [1, 3, 5, 6, 9, 13]) {
    for (let current = 0; current < 27; current += 1) {
      const items = pageItems(27, current, slots);
      assert.ok(items.length <= Math.max(slots, 1), `${slots}/${current}`);
      assert.ok(items.includes(current), `${slots}/${current}`);
    }
  }
});

test("keeps the pages next to the current one visible", () => {
  // page 7 of 27 in 9 slots: 8 must be shown, not only reachable by "다음"
  assert.deepEqual(pageItems(27, 6, 9), [
    0,
    "gap-start",
    4,
    5,
    6,
    7,
    8,
    "gap-end",
    26,
  ]);
  assert.deepEqual(pageItems(27, 20, 9), [
    0,
    "gap-start",
    18,
    19,
    20,
    21,
    22,
    "gap-end",
    26,
  ]);
  for (let slots = 5; slots <= 15; slots += 1) {
    for (let current = 0; current < 27; current += 1) {
      const items = pageItems(27, current, slots);
      if (current > 0)
        assert.ok(items.includes(current - 1), `${slots}/${current}`);
      if (current < 26)
        assert.ok(items.includes(current + 1), `${slots}/${current}`);
    }
  }
});
