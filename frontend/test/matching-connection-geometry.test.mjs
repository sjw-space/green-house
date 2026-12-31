import assert from "node:assert/strict";
import test from "node:test";
import {
  connectionLayout,
  selectionBoundaries,
} from "../src/features/sales/ui/auction/auction-matching/connectionGeometry.ts";

const area = {
  top: 100,
  bottom: 500,
  offset: 0,
  boundaryHeight: 28,
  scrollbarWidth: 0,
};
const viewports = { lot: area, result: area };
const origin = { top: 0, width: 100 };
const row = (top, height = 30) => ({ top, bottom: top + height, height });
const edge = (values) => ({
  lotId: 1,
  resultId: 10,
  lot: row(200),
  result: row(132, 28),
  selected: true,
  draft: false,
  ...values,
});

test("a collapsed group with a visible notice row gets no edge strip", () => {
  const collapsed = "2026-10-07/";
  assert.deepEqual(
    selectionBoundaries(
      [{ side: "result", id: 10, row: row(132, 28), collapsed }],
      viewports,
    ),
    [],
  );
  const { positions, boundaries } = connectionLayout(
    [edge({ resultCollapsed: collapsed })],
    viewports,
    origin,
  );
  assert.deepEqual(boundaries, []);
  assert.equal(positions.length, 1);
  assert.equal(positions[0].to, 146);
});

test("a notice row scrolled out of view is reported at the nearest edge", () => {
  const collapsed = "2026-10-07/";
  const [above] = selectionBoundaries(
    [10, 11].map((id) => ({
      side: "result",
      id,
      row: row(60, 28),
      collapsed,
    })),
    viewports,
  );
  assert.equal(above.direction, "ABOVE");
  assert.equal(above.kind, "collapsed");
  assert.equal(above.count, 2);

  const { boundaries } = connectionLayout(
    [10, 11].map((resultId) =>
      edge({ resultId, result: row(520, 28), resultCollapsed: collapsed }),
    ),
    viewports,
    origin,
  );
  assert.equal(boundaries.length, 1);
  assert.equal(boundaries[0].direction, "BELOW");
  assert.equal(boundaries[0].kind, "collapsed");
  assert.equal(boundaries[0].count, 2);
});

test("a collapsed group draws one line for the focused item only", () => {
  const resultCollapsed = "2026-10-07/";
  const { positions } = connectionLayout(
    [
      edge({ resultCollapsed }),
      edge({ resultId: 11, resultCollapsed }),
      edge({ lotId: 2, selected: false, resultCollapsed }),
      edge({ resultId: 12, draft: true, resultCollapsed }),
    ],
    viewports,
    origin,
  );
  assert.equal(positions.length, 1);
  assert.equal(positions[0].draft, false);
});

test("expanded rows keep their own lines and scroll strips", () => {
  const { positions, boundaries } = connectionLayout(
    [edge(), edge({ resultId: 11, result: row(700) })],
    viewports,
    origin,
  );
  assert.equal(positions.length, 2);
  assert.equal(boundaries[0].kind, "scroll");
});
