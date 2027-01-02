import assert from "node:assert/strict";
import test from "node:test";
import {
  climbSelection,
  findSelectionPath,
  isOnSelectionPath,
  isSecondClick,
} from "../src/features/orchid-management/lib/selectionPath.ts";

const group = (id, bedZoneId) => ({
  id,
  bedZoneId,
  varietyName: `품종 ${id}`,
  houseId: 2,
  houseNumber: 2,
  physicalBedNumber: 1,
  bedZoneName: "좌측",
});
const farm = {
  id: 2,
  number: 2,
  physicalBeds: [
    {
      id: 21,
      houseId: 2,
      houseNumber: 2,
      number: 1,
      bedZones: [
        { id: 211, name: "좌측", orchidGroups: [group(1, 211), group(2, 211)] },
        { id: 212, name: "우측", orchidGroups: [group(3, 212)] },
      ],
    },
  ],
};
const selectGroup = (orchidGroupId) => ({
  type: "ORCHID_GROUP",
  orchidGroupId,
});
const house = { type: "HOUSE", houseId: 2 };
const bed = { type: "PHYSICAL_BED", physicalBedId: 21 };
const zone = (bedZoneId) => ({ type: "BED_ZONE", bedZoneId });
const pathOf = (selection) => findSelectionPath(farm, selection);
/** A double click on `clicked` while `selection` is selected on the path down to `trail`. */
const climb = (clicked, selection, trail = selection) =>
  climbSelection(pathOf(clicked), { selection, path: pathOf(trail) });

test("double clicks on one group climb zone, bed, house and stop there", () => {
  const start = selectGroup(1);
  assert.deepEqual(climb(start, start), zone(211));
  assert.deepEqual(climb(start, zone(211), start), bed);
  assert.deepEqual(climb(start, bed, start), house);
  assert.deepEqual(climb(start, house, start), house);
});

test("a double click on a group that was not selected starts at its zone", () => {
  // The page opens with the house selected.
  assert.deepEqual(climb(selectGroup(1), house), zone(211));
  // Its own zone and bed are selected, but by way of another group.
  assert.deepEqual(climb(selectGroup(2), zone(211), selectGroup(1)), zone(211));
  assert.deepEqual(climb(selectGroup(3), bed, selectGroup(1)), zone(212));
});

test("a double click on an empty cell climbs from its zone", () => {
  assert.deepEqual(climb(zone(212), house), bed);
  assert.deepEqual(climb(zone(212), zone(212)), bed);
  assert.deepEqual(climb(zone(212), bed, zone(212)), house);
  assert.deepEqual(climb(zone(212), bed, zone(211)), bed);
});

test("the path names every unit above the selection", () => {
  const path = pathOf(selectGroup(3));
  assert.deepEqual(
    [path.house.number, path.bed.number, path.zone.name, path.group.name],
    [2, 1, "우측", "품종 3"],
  );
  assert.ok(isOnSelectionPath(path, house));
  assert.ok(isOnSelectionPath(path, bed));
  assert.ok(isOnSelectionPath(path, zone(212)));
  assert.ok(!isOnSelectionPath(path, zone(211)));
  assert.equal(pathOf(selectGroup(99)), null);
});

test("a selected group on a bed that is not loaded keeps its path", () => {
  const far = { ...group(7, 531), houseId: 5, houseNumber: 5 };
  const path = findSelectionPath(farm, selectGroup(7), far);
  assert.equal(path.house.number, 5);
  assert.equal(path.loaded, false);
});

test("only two clicks on the same thing make a double click", () => {
  const first = { key: "group:1", timeStamp: 1000, before: null };
  const click = { key: "group:1", timeStamp: 1200, detail: 1 };
  assert.ok(isSecondClick(first, click));
  assert.ok(!isSecondClick(null, click));
  assert.ok(!isSecondClick(first, { ...click, key: "group:2" }));
  assert.ok(!isSecondClick(first, { ...click, timeStamp: 1600 }));
  // The system allows a slower double click than ours.
  assert.ok(isSecondClick(first, { ...click, timeStamp: 1600, detail: 2 }));
  // Holding Enter repeats clicks.
  assert.ok(!isSecondClick(first, { ...click, detail: 0 }));
});
