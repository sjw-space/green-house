import { BLOCK_COLORS, THEME_COLORS } from "@/shared/config/colors";
import type { StatusBadgeTone } from "@/shared/ui/StatusBadge";
import type { OrchidGroup, OrchidGroupStatusCategory } from "./types";

/**
 * How an orchid group looks as a block on a plan of beds or on the farm map. What needs a look is
 * coloured; the rest, most of the farm, stays pale.
 */
export const ORCHID_BLOCK_COLORS = {
  NORMAL: BLOCK_COLORS.normal,
  WARNING: BLOCK_COLORS.warning,
  ABNORMAL: BLOCK_COLORS.abnormal,
  /** Sold, discarded or cancelled. */
  INACTIVE: BLOCK_COLORS.faded,
  SELECTED: {
    fill: THEME_COLORS["map-selected-soft"],
    border: THEME_COLORS["map-selected"],
  },
  /** Not among the results of a search. */
  MUTED: BLOCK_COLORS.faded,
} as const;

export const ORCHID_STATUS_TEXT_COLORS: Record<
  OrchidGroupStatusCategory,
  string
> = {
  NORMAL: THEME_COLORS["foreground-subtle"],
  WARNING: THEME_COLORS.warning,
  ABNORMAL: THEME_COLORS.destructive,
  INACTIVE: THEME_COLORS["muted-foreground"],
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
