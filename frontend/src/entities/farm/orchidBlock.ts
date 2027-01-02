import type { StatusBadgeTone } from "@/shared/ui/StatusBadge";
import type { OrchidGroup, OrchidGroupStatusCategory } from "./types";

/**
 * How an orchid group looks as a block on a plan of beds or on the farm map. What needs a look is
 * coloured; the rest, most of the farm, stays pale.
 */
export const ORCHID_BLOCK_COLORS = {
  NORMAL: { fill: "#eef5ea", border: "#c3d5c0" },
  WARNING: { fill: "#fff1d6", border: "#d9ae62" },
  ABNORMAL: { fill: "#ffe9e6", border: "#d98f87" },
  /** Sold, discarded or cancelled. */
  INACTIVE: { fill: "#edf0ec", border: "#d6d8d4" },
  /** Same as `map-selected` in globals.css, for the map, which cannot read CSS variables. */
  SELECTED: { fill: "#e3edff", border: "#1d62e0" },
  /** Not among the results of a search. */
  MUTED: { fill: "#edf0ec", border: "#d6d8d4" },
} as const;

export const ORCHID_STATUS_TEXT_COLORS: Record<
  OrchidGroupStatusCategory,
  string
> = {
  NORMAL: "#344138",
  WARNING: "#8a4b00",
  ABNORMAL: "#a8352c",
  INACTIVE: "#5f6c63",
};

export const ORCHID_STATUS_TONES: Record<
  OrchidGroupStatusCategory,
  StatusBadgeTone
> = {
  NORMAL: "gray",
  WARNING: "orange",
  ABNORMAL: "red",
  INACTIVE: "gray",
};

/** A block this wide has room for the quantity and the size on one line. */
export const WIDE_BLOCK_PX = 130;

/**
 * How many lines of text fit in a block of this height, at the normal text size. 0 is no text,
 * 1 the name (and the quantity in a wide block), 4 everything in a narrow one.
 */
export function orchidBlockLines(heightPx: number): 0 | 1 | 2 | 3 | 4 {
  if (heightPx < 16) return 0;
  if (heightPx < 44) return 1;
  if (heightPx < 68) return 2;
  return heightPx < 88 ? 3 : 4;
}

/** "3년생 3.5"" */
export function formatOrchidSpec(
  group: Pick<OrchidGroup, "ageYear" | "potSize">,
) {
  return [group.ageYear ? `${group.ageYear}년생` : null, group.potSize]
    .filter(Boolean)
    .join(" ");
}

export function countOrchidStatuses(
  groups: Array<{ statusCategory: OrchidGroupStatusCategory }>,
) {
  return {
    warning: groups.filter((group) => group.statusCategory === "WARNING")
      .length,
    abnormal: groups.filter((group) => group.statusCategory === "ABNORMAL")
      .length,
  };
}
