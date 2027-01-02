import assert from "node:assert/strict";
import test from "node:test";
import {
  clampMatchingListsShare,
  clampPhotoShare,
} from "../src/features/sales/lib/photoShare.ts";

test("the photo keeps a least width and leaves room for the slip", () => {
  assert.equal(clampPhotoShare(452, 1440, 16), 31.4);
  // 14rem at least.
  assert.equal(clampPhotoShare(20, 1440, 16), 15.6);
  // The list and 24rem of the slip stay.
  assert.equal(clampPhotoShare(1400, 1440, 16), 56.4);
});

test("a window too narrow for all three keeps the least photo", () => {
  assert.equal(clampPhotoShare(600, 760, 16), 29.5);
});

test("larger letters need more room", () => {
  assert.equal(clampPhotoShare(20, 1440, 20), 19.4);
});

test("the lists of the matching window and the photo beside them keep their least widths", () => {
  assert.equal(clampMatchingListsShare(880, 1440, 16), 61.1);
  assert.equal(clampMatchingListsShare(100, 1440, 16), 51.1);
  assert.equal(clampMatchingListsShare(1400, 1440, 16), 84.4);
  // Too narrow for both: the photo keeps its width.
  assert.equal(clampMatchingListsShare(100, 760, 16), 70.5);
});
