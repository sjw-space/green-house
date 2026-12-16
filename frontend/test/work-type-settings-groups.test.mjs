import assert from "node:assert/strict";
import test from "node:test";
import {
  applyGeneralOrder,
  groupWorkTypes,
  moveGeneralWorkType,
} from "../src/features/settings/lib/workTypeGroups.ts";

const workTypes = [
  { id: 1, name: "입고", category: "NOT_REGISTERED" },
  { id: 2, name: "농약", category: "GENERAL" },
  { id: 3, name: "분갈이", category: "STRUCTURE_CHANGE" },
  { id: 4, name: "비료", category: "GENERAL" },
  { id: 5, name: "메모", category: "GENERAL" },
];

test("groups work types by server category in list order", () => {
  const groups = groupWorkTypes(workTypes);
  assert.deepEqual(
    groups.GENERAL.map((item) => item.id),
    [2, 4, 5],
  );
  assert.deepEqual(
    groups.STRUCTURE_CHANGE.map((item) => item.id),
    [3],
  );
  assert.deepEqual(
    groups.NOT_REGISTERED.map((item) => item.id),
    [1],
  );
});

test("moves a general type among general types only", () => {
  assert.deepEqual(moveGeneralWorkType(workTypes, 4, -1), [4, 2, 5]);
  assert.deepEqual(moveGeneralWorkType(workTypes, 4, 1), [2, 5, 4]);
  assert.equal(moveGeneralWorkType(workTypes, 2, -1), null);
  assert.equal(moveGeneralWorkType(workTypes, 5, 1), null);
  assert.equal(moveGeneralWorkType(workTypes, 3, 1), null);
});

test("applies a general order without moving other categories", () => {
  const reordered = applyGeneralOrder(workTypes, [5, 2, 4]);
  assert.deepEqual(
    reordered.map((item) => item.id),
    [1, 5, 3, 2, 4],
  );
  assert.equal(applyGeneralOrder(workTypes, [5, 99, 4]), workTypes);
});
