import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

const source = new URL("../src/", import.meta.url).href;
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    const path = specifier.startsWith("@/")
      ? source + specifier.slice(2)
      : specifier;
    return nextResolve(
      /^(\.|file:)/.test(path) && !/\.[a-z]+$/i.test(path)
        ? `${path}.ts`
        : path,
      context,
    );
  },
});
const {
  defaultResultPlacement,
  inferReleasedPlacement,
  sourceReferencePlacements,
} =
  await import("../src/features/work-record/model/work-types/structure-change/structureChangeExecutionModel.ts");
hooks.deregister();

const group = {
  id: 7,
  varietyName: "설원",
  quantity: 200,
  bedZoneId: 1,
  startPosition: 4,
  endPosition: 14,
};

function parts(input, released = inferReleasedPlacement(group, Number(input))) {
  return sourceReferencePlacements([{ group }], {
    inputQuantities: { 7: input },
    releasedPlacements: { 7: released },
  }).map(({ kind, startCell, endCell, quantity }) => [
    kind,
    startCell,
    endCell,
    quantity,
  ]);
}

test("working a whole source empties all of its cells", () => {
  assert.deepEqual(parts("200"), [["SOURCE", 5, 14, 200]]);
});

test("working some of a source empties only the released cells at its end", () => {
  assert.deepEqual(parts("80"), [
    ["SOURCE_REMAINING", 5, 10, 120],
    ["SOURCE", 11, 14, 80],
  ]);
});

test("without released cells in the source, nothing of it is free", () => {
  assert.deepEqual(parts("80", null), [["SOURCE_REMAINING", 5, 14, 120]]);
  assert.deepEqual(parts("", null), [["SOURCE_REMAINING", 5, 14, 200]]);
  const elsewhere = { bedZoneId: 2, startCell: 8, endCell: 14 };
  assert.deepEqual(parts("80", elsewhere), [["SOURCE_REMAINING", 5, 14, 120]]);
});

test("a result starts in the cells that its source leaves", () => {
  const released = inferReleasedPlacement(group, 80);
  const start = (quantity, workTypeCode = "REPOT") =>
    defaultResultPlacement(group, quantity, released, workTypeCode);
  assert.equal(start(200).startCell, 5);
  assert.equal(start(80).startCell, 11);
  assert.equal(start(80, "MOVEMENT"), null);
});

test("a source of one cell leaves none when only some of it is worked", () => {
  const oneCell = { ...group, endPosition: 5 };
  const released = inferReleasedPlacement(oneCell, 80);
  assert.equal(released, null);
  assert.equal(defaultResultPlacement(oneCell, 80, released, "REPOT"), null);
});

test("the released cells end where the source ends, also within a cell", () => {
  const released = inferReleasedPlacement({ ...group, endPosition: 13.5 }, 80);
  assert.equal(released.endCell, 14);
  assert.equal(released.endPosition, 13.5);
});
