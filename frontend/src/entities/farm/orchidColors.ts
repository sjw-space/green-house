import { VARIETY_COLORS } from "@/shared/config/colors";
import type { OrchidGroup } from "./types";

export function getOrchidVarietyColor(group: OrchidGroup) {
  if (group.varietyColor) {
    return {
      fill: group.varietyColor,
      border: darkenHexColor(group.varietyColor),
    };
  }
  const key = group.varietyId
    ? `variety:${group.varietyId}`
    : `${group.genus ?? ""}:${group.varietyName}`;
  const hash = hashString(key);

  return VARIETY_COLORS[hash % VARIETY_COLORS.length];
}

function getTextColor(r: number, g: number, b: number): "black" | "white" {
  const toLinear = (value: number) => {
    const s = value / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };

  const luminance =
    0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);

  return luminance > 0.179 ? "black" : "white";
}

export function getTextColorForHex(color: string) {
  const value = Number.parseInt(color.slice(1), 16);
  return getTextColor((value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff);
}

function darkenHexColor(color: string) {
  const value = Number.parseInt(color.slice(1), 16);
  const channel = (shift: number) =>
    Math.round(((value >> shift) & 0xff) * 0.72);
  return `#${[channel(16), channel(8), channel(0)]
    .map((item) => item.toString(16).padStart(2, "0"))
    .join("")}`;
}

function hashString(value: string) {
  let hash = 0;

  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) | 0;
  }

  return Math.abs(hash);
}
