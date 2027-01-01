import type {
  FarmStatusOrchidGroupList,
  HouseStatusSummary,
} from "@/entities/farm/types";

/** Opens 난 묶음 관리 at what is selected on the map. */
export function createManagementHref(
  selection: FarmStatusOrchidGroupList | null,
  selectedHouse: HouseStatusSummary | null,
) {
  const params = new URLSearchParams();
  const startBedId = resolveStartBedId(selection, selectedHouse);

  if (startBedId != null) {
    params.set("startBedId", String(startBedId));
  }
  params.set("bedCount", "3");

  if (selection?.targetType === "PHYSICAL_BED") {
    params.set("physicalBedId", String(selection.targetId));
  }

  if (selection?.targetType === "BED_ZONE") {
    params.set("bedZoneId", String(selection.targetId));
  }

  const query = params.toString();
  return query ? `/orchid-groups?${query}` : "/orchid-groups";
}

function resolveStartBedId(
  selection: FarmStatusOrchidGroupList | null,
  selectedHouse: HouseStatusSummary | null,
) {
  if (selection?.targetType === "PHYSICAL_BED") {
    return selection.targetId;
  }

  return (
    selection?.items[0]?.physicalBedId ??
    selectedHouse?.physicalBeds[0]?.id ??
    null
  );
}
