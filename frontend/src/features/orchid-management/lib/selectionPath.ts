import type { House, OrchidGroup } from "@/entities/farm/types";
import type { OrchidSelection } from "../model/types";

/** Where a selection is, from the house down to the unit itself. */
export type SelectionPath = {
  house: { id: number; number: number };
  bed: { id: number; number: number } | null;
  zone: { id: number; name: string } | null;
  group: { id: number; name: string } | null;
  /** False for a group on a bed that is not loaded: its bed and zone cannot be picked yet. */
  loaded: boolean;
};

export function findSelectionPath(
  house: House,
  selection: OrchidSelection,
  /** The selected group as last seen, for when its bed is not loaded. */
  knownGroup: OrchidGroup | null = null,
): SelectionPath | null {
  if (selection.type === "HOUSE") {
    const number =
      house.physicalBeds.find((bed) => bed.houseId === selection.houseId)
        ?.houseNumber ?? (house.id === selection.houseId ? house.number : null);
    return number == null
      ? null
      : {
          house: { id: selection.houseId, number },
          bed: null,
          zone: null,
          group: null,
          loaded: true,
        };
  }

  for (const bed of house.physicalBeds) {
    const upToBed = {
      house: { id: bed.houseId, number: bed.houseNumber },
      bed: { id: bed.id, number: bed.number },
      loaded: true,
    };
    if (selection.type === "PHYSICAL_BED") {
      if (bed.id === selection.physicalBedId)
        return { ...upToBed, zone: null, group: null };
      continue;
    }
    for (const zone of bed.bedZones) {
      const upToZone = { ...upToBed, zone: { id: zone.id, name: zone.name } };
      if (selection.type === "BED_ZONE") {
        if (zone.id === selection.bedZoneId)
          return { ...upToZone, group: null };
        continue;
      }
      const group = zone.orchidGroups.find(
        (item) => item.id === selection.orchidGroupId,
      );
      if (group)
        return {
          ...upToZone,
          group: { id: group.id, name: group.varietyName },
        };
    }
  }

  if (
    selection.type === "ORCHID_GROUP" &&
    knownGroup?.id === selection.orchidGroupId
  ) {
    return {
      house: { id: knownGroup.houseId, number: knownGroup.houseNumber },
      bed: { id: 0, number: knownGroup.physicalBedNumber },
      zone: { id: knownGroup.bedZoneId, name: knownGroup.bedZoneName },
      group: { id: knownGroup.id, name: knownGroup.varietyName },
      loaded: false,
    };
  }
  return null;
}

/** Whether the selection is the end of the path or one of the units above it. */
export function isOnSelectionPath(
  path: SelectionPath | null,
  selection: OrchidSelection,
) {
  if (!path) return false;
  switch (selection.type) {
    case "HOUSE":
      return path.house.id === selection.houseId;
    case "PHYSICAL_BED":
      return path.loaded && path.bed?.id === selection.physicalBedId;
    case "BED_ZONE":
      return path.zone?.id === selection.bedZoneId;
    case "ORCHID_GROUP":
      return path.group?.id === selection.orchidGroupId;
  }
}

/**
 * What a double click selects: one unit above what was selected before its first click, which
 * itself selects the group or zone under the pointer. The climb goes on only from the same group
 * (or, on empty cells, the same zone); anywhere else it starts over.
 */
export function climbSelection(
  /** The path of the group or, on an empty cell, the zone that was clicked. */
  clicked: SelectionPath,
  before: { selection: OrchidSelection | null; path: SelectionPath | null },
): OrchidSelection {
  const sameStart = clicked.group
    ? before.path?.group?.id === clicked.group.id
    : before.path?.zone?.id === clicked.zone?.id;
  const from = sameStart ? before.selection?.type : undefined;

  if (!clicked.bed || from === "PHYSICAL_BED" || from === "HOUSE")
    return { type: "HOUSE", houseId: clicked.house.id };
  if (!clicked.zone || !clicked.group || from === "BED_ZONE")
    return { type: "PHYSICAL_BED", physicalBedId: clicked.bed.id };
  return { type: "BED_ZONE", bedZoneId: clicked.zone.id };
}

/** Two taps count as a double click within this time; a mouse also follows its system setting. */
const DOUBLE_CLICK_MS = 500;

/**
 * What of a click event tells a double click. The time is that of the tap itself: the handler can
 * run later, while the selection of the first tap is still being drawn.
 */
export type MapClick = { detail: number; timeStamp: number };

export type FirstClick<TBefore> = {
  key: string;
  timeStamp: number;
  before: TBefore;
};

/** `detail` is that of the click event: how many clicks in a row, 0 from the keyboard. */
export function isSecondClick(
  first: FirstClick<unknown> | null,
  click: { key: string } & MapClick,
) {
  return (
    first != null &&
    first.key === click.key &&
    click.detail > 0 &&
    (click.detail % 2 === 0 ||
      click.timeStamp - first.timeStamp <= DOUBLE_CLICK_MS)
  );
}
