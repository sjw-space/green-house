import { ORCHID_BLOCK_COLORS } from "@/entities/farm/orchidBlock";
import { getOrchidVarietyColor } from "@/entities/farm/orchidColors";
import type {
  FarmStatusOrchidGroupList,
  FarmZoomLevel,
  HouseStatusSummary,
} from "@/entities/farm/types";
import type { FarmStatusColorMode } from "../model/types";

export const farmStatusZoomOrder: FarmZoomLevel[] = [
  "FARM",
  "HOUSE",
  "PHYSICAL_BED",
  "BED_ZONE",
];

export function getNextZoomLevel(current: FarmZoomLevel): FarmZoomLevel {
  const currentIndex = farmStatusZoomOrder.indexOf(current);
  return farmStatusZoomOrder[
    Math.min(currentIndex + 1, farmStatusZoomOrder.length - 1)
  ];
}

export function getPreviousZoomLevel(current: FarmZoomLevel): FarmZoomLevel {
  const currentIndex = farmStatusZoomOrder.indexOf(current);
  return farmStatusZoomOrder[Math.max(currentIndex - 1, 0)];
}

export function zoomLabel(level: FarmZoomLevel): string {
  return {
    FARM: "전체",
    HOUSE: "동",
    PHYSICAL_BED: "다이",
    BED_ZONE: "구역",
  }[level];
}

export function selectionTitle(
  selection: FarmStatusOrchidGroupList | null,
  selectedHouse: HouseStatusSummary | null,
): string {
  if (selection) {
    return `${selection.targetName} 난 묶음 목록`;
  }
  if (selectedHouse) {
    return `${selectedHouse.houseName} 난 묶음 목록`;
  }
  return "난 묶음 목록";
}

export function hasHouseWarning(house: HouseStatusSummary | null): boolean {
  return Boolean(house && (house.warningCount > 0 || house.repotDueCount > 0));
}

/** From no age to five years and older. */
export const AGE_COLORS = [
  { fill: "#c4b5fd", border: "#a78bfa" },
  { fill: "#a78bfa", border: "#8b5cf6" },
  { fill: "#8b5cf6", border: "#6d28d9" },
  { fill: "#6d28d9", border: "#4c1d95" },
];
const AGE_LABELS = ["년생 미지정", "1~2년생", "3~4년생", "5년생 이상"];
const OTHER_COLORS = { fill: "#94a3b8", border: "#64748b" };

export type ColorLegendItem = { fill: string; border: string; label: string };

/** Legend entries for the map's colour mode; varieties beyond six are counted. */
export function getColorLegendItems(
  colorMode: FarmStatusColorMode,
  houses: HouseStatusSummary[],
): ColorLegendItem[] {
  if (colorMode === "STATUS") {
    return [
      { ...ORCHID_BLOCK_COLORS.NORMAL, label: "정상" },
      { ...ORCHID_BLOCK_COLORS.WARNING, label: "주의" },
      { ...ORCHID_BLOCK_COLORS.ABNORMAL, label: "이상·병해충" },
    ];
  }

  if (colorMode === "AGE") {
    return AGE_COLORS.map((colors, index) => ({
      ...colors,
      label: AGE_LABELS[index],
    }));
  }

  const groups = houses.flatMap((house) =>
    house.physicalBeds.flatMap((bed) =>
      bed.bedZones.flatMap((zone) => zone.orchidGroups),
    ),
  );
  const uniqueGroups = new Map<string, (typeof groups)[number]>();
  groups.forEach((group) => {
    const key = String(group.varietyId ?? group.varietyName);
    if (!uniqueGroups.has(key)) {
      uniqueGroups.set(key, group);
    }
  });
  const varieties = [...uniqueGroups.values()];
  const visibleVarieties = varieties.slice(0, 6).map((group) => ({
    ...getOrchidVarietyColor(group),
    label: group.varietyName,
  }));
  if (varieties.length > visibleVarieties.length) {
    visibleVarieties.push({
      ...OTHER_COLORS,
      label: `외 ${varieties.length - visibleVarieties.length}개`,
    });
  }
  return visibleVarieties.length > 0
    ? visibleVarieties
    : [{ ...OTHER_COLORS, label: "품종 없음" }];
}
