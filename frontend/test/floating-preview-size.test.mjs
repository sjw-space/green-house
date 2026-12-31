import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_PREVIEW_WIDTH,
  clampPreviewWidth,
  positionClearOf,
  resizedPreview,
} from "../src/features/sales/lib/floatingPreviewSize.ts";

const area = { width: 1000, height: 800 };
const size = { width: 352, height: 376 };
const origin = { x: 300, y: 300 };

test("the preview opens twice as large as before and stays inside small screens", () => {
  assert.equal(DEFAULT_PREVIEW_WIDTH, 176 * 2);
  assert.equal(clampPreviewWidth(352, area), 352);
  assert.equal(clampPreviewWidth(352, { width: 300, height: 800 }), 284);
  assert.equal(clampPreviewWidth(20, area), 176);
});

test("every edge keeps the opposite edge in place", () => {
  const drag = (edge, dx, dy) =>
    resizedPreview({ edge, origin, size, dx, dy, area });
  assert.deepEqual(drag("e", 40, 0), { width: 392, position: origin });
  assert.deepEqual(drag("s", 0, 40), { width: 392, position: origin });
  assert.deepEqual(drag("w", -40, 0), {
    width: 392,
    position: { x: 260, y: 300 },
  });
  assert.deepEqual(drag("nw", -40, -10), {
    width: 392,
    position: { x: 260, y: 260 },
  });
  assert.deepEqual(drag("ne", 5, -40), {
    width: 392,
    position: { x: 300, y: 260 },
  });
});

test("dragging past the visible area stops at its border", () => {
  const right = resizedPreview({
    edge: "e",
    origin,
    size,
    dx: 5000,
    dy: 0,
    area,
  });
  assert.ok(300 + right.width <= 992);
  assert.ok(300 + right.width + 24 <= 792);
  const left = resizedPreview({
    edge: "w",
    origin,
    size,
    dx: -5000,
    dy: 0,
    area,
  });
  assert.ok(left.position.x >= 8);
});

test("the preview makes way for a covered field, above or below it first", () => {
  const at = { x: 12, y: 412 };
  const field = { x: 100, y: 500, width: 100, height: 60 };
  assert.deepEqual(positionClearOf(at, size, { ...field, x: 500 }, area), at);
  assert.deepEqual(positionClearOf(at, size, field, area), { x: 12, y: 112 });
  // Too tall to fit above or below.
  const high = { ...field, y: 300, height: 150 };
  assert.deepEqual(positionClearOf({ x: 12, y: 200 }, size, high, area), {
    x: 212,
    y: 200,
  });
  // Nowhere to go: it stays where the person can drag it.
  const small = { width: 370, height: 400 };
  assert.deepEqual(
    positionClearOf({ x: 8, y: 8 }, size, { ...field, y: 200 }, small),
    {
      x: 8,
      y: 8,
    },
  );
});
