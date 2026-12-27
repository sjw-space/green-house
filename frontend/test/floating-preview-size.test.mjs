import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_PREVIEW_WIDTH,
  clampPreviewWidth,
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
