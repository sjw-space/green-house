import assert from "node:assert/strict";
import test from "node:test";
import {
  photoSizeOf,
  photoWidths,
  pressedTwiceSize,
  shownPhotoWidth,
} from "../src/features/sales/lib/photoZoom.ts";

const sheet = 1700 / 2200;

test("a sheet opens at a width to read and can be seen whole", () => {
  const widths = photoWidths({ width: 1400, height: 720 }, sheet, 16);
  assert.equal(Math.round(widths.whole), 556);
  assert.equal(widths.width, 1100);
  // A narrow window: no wider than the window.
  assert.equal(photoWidths({ width: 900, height: 720 }, sheet, 16).width, 900);
});

test("a wide photo is never opened smaller than when it is seen whole", () => {
  const widths = photoWidths({ width: 1400, height: 800 }, 1.7, 16);
  assert.equal(widths.whole, 1360);
  assert.equal(widths.width, 1360);
});

test("zooming stays between the whole photo and the largest size", () => {
  const widths = photoWidths({ width: 1400, height: 720 }, sheet, 16);
  assert.equal(shownPhotoWidth(100, widths), widths.whole);
  assert.equal(shownPhotoWidth(99999, widths), widths.max);
  assert.equal(photoSizeOf(300, widths), "whole");
  assert.equal(photoSizeOf(800, widths), 800);
  assert.equal(photoSizeOf(1100.4, widths), "width");
});

test("two presses enlarge, two more go back to the reading width", () => {
  const widths = photoWidths({ width: 1400, height: 720 }, sheet, 16);
  assert.equal(pressedTwiceSize("whole", widths), "width");
  assert.equal(pressedTwiceSize("width", widths), 2200);
  assert.equal(pressedTwiceSize(2200, widths), "width");
  // On a phone the whole photo is already as wide as the screen.
  const phone = photoWidths({ width: 390, height: 680 }, sheet, 16);
  assert.equal(pressedTwiceSize("whole", phone), 780);
});
