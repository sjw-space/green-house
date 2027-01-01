import { divIcon, type LeafletMouseEvent } from "leaflet";
import {
  formatOrchidSpec,
  ORCHID_STATUS_TEXT_COLORS,
  WIDE_BLOCK_PX,
} from "@/entities/farm/orchidBlock";
import type { OrchidGroup } from "@/entities/farm/types";

export function stopLeafletClick(event: LeafletMouseEvent) {
  event.originalEvent.preventDefault();
  event.originalEvent.stopPropagation();
}

/** Names the house below it, no narrower than the house and no wider than `maxWidth`. */
export function createHouseCardIcon({
  abnormalCount,
  groupCount,
  houseNumber,
  maxWidth,
  minWidth,
  oneLine = false,
  selected,
  warningCount,
}: {
  abnormalCount: number;
  groupCount: number;
  houseNumber: number;
  maxWidth: number;
  minWidth: number;
  /** Phones: the colours of the blocks tell which house needs a look. */
  oneLine?: boolean;
  selected: boolean;
  warningCount: number;
}) {
  const statuses = oneLine
    ? ""
    : [
        warningCount > 0
          ? `<span style="color:${ORCHID_STATUS_TEXT_COLORS.WARNING}">주의 ${warningCount}</span>`
          : "",
        abnormalCount > 0
          ? `<span style="color:${ORCHID_STATUS_TEXT_COLORS.ABNORMAL}">이상 ${abnormalCount}</span>`
          : "",
      ].join("");
  const border = selected ? "border-map-selected" : "border-input";
  // Centred below the house; a card that is as wide as the house lines up with it.
  return htmlIcon(
    `<div class="absolute top-1.5 left-0 w-max -translate-x-1/2 rounded-sm border ${border} bg-white px-1.5 py-px font-sans text-meta whitespace-nowrap text-foreground" style="min-width:${Math.round(minWidth)}px;max-width:${Math.round(maxWidth)}px">` +
      `<div class="flex flex-wrap items-baseline justify-between gap-x-1.5"><span class="text-sm font-semibold">${houseNumber}동</span><span>${groupCount}묶음</span></div>` +
      (statuses
        ? `<div class="flex flex-wrap gap-x-1.5 font-semibold">${statuses}</div>`
        : "") +
      "</div>",
  );
}

/** Zoomed out on a phone a house is too narrow for more than its number. */
export function createHouseNumberIcon({
  houseNumber,
  selected,
}: {
  houseNumber: number;
  selected: boolean;
}) {
  return htmlIcon(
    `<div class="absolute top-0.5 left-0 min-w-5 -translate-x-1/2 rounded-sm border px-0.5 text-center font-sans text-meta font-semibold ${labelColor(selected)}">${houseNumber}</div>`,
  );
}

/**
 * The name of a bed or a zone. `line` counts the lines of names away from it: the name of a bed
 * goes below those of its zones.
 */
export function createNameIcon({
  line = 0,
  selected,
  side,
  text,
}: {
  line?: number;
  selected: boolean;
  side: "above" | "below";
  text: string;
}) {
  const offset = `${0.125 + line * 1.375}rem`;
  return htmlIcon(
    `<div class="absolute left-0 h-5 -translate-x-1/2 rounded-sm border px-1 font-sans text-meta leading-4.5 whitespace-nowrap ${labelColor(selected)}" style="${side === "below" ? "top" : "bottom"}:${offset}">${escapeHtml(text)}</div>`,
  );
}

const BLOCK_LINE_PX = 19;

/** What fits in the block, in the order of docs/05-ui-guide.md. `null` when no name fits. */
export function createOrchidBlockIcon({
  color,
  fontScale,
  group,
  height,
  plain,
  width,
}: {
  color: string;
  fontScale: number;
  group: OrchidGroup;
  height: number;
  /** On the colour of a variety or an age, where the colour of a status cannot be read. */
  plain: boolean;
  width: number;
}) {
  const textWidth = width / fontScale;
  const textHeight = height / fontScale;
  // Room for three letters of a name, or for two and "…".
  if (textWidth < 50 || textHeight < 16) return null;

  const wide = textWidth >= WIDE_BLOCK_PX;
  const fits = (text: string) => textFits(text, width, fontScale);
  const name = escapeHtml(group.varietyName);
  const quantity = `${group.quantity.toLocaleString("ko-KR")}분`;
  const spec = escapeHtml(formatOrchidSpec(group));
  const cells =
    group.startPosition != null && group.endPosition != null
      ? `${Math.floor(group.startPosition) + 1}-${Math.ceil(group.endPosition)}칸`
      : "";
  const status =
    group.statusCategory === "NORMAL"
      ? ""
      : `<span class="shrink-0 text-meta font-semibold" ${plain ? "" : `style="color:${ORCHID_STATUS_TEXT_COLORS[group.statusCategory]}"`}>${escapeHtml(group.status)}</span>`;
  const bold = (text: string) => `<span class="font-semibold">${text}</span>`;
  const small = (text: string) =>
    text ? `<span class="text-meta">${text}</span>` : "";

  const lines = (
    wide
      ? [
          `<span class="flex justify-between gap-1.5"><span class="truncate font-semibold">${name}</span>${status}</span>`,
          `${bold(quantity)}${spec ? ` ${small(spec)}` : ""}`,
          small(cells),
        ]
      : // A number that is cut reads as another number: it waits for a closer zoom.
        [
          bold(name),
          fits(quantity) ? bold(quantity) : "",
          status,
          fits(spec) ? small(spec) : "",
          fits(cells) ? small(cells) : "",
        ]
  )
    .filter(Boolean)
    .slice(0, Math.max(1, Math.floor((textHeight - 4) / BLOCK_LINE_PX)))
    .map((line) => `<div class="truncate">${line}</div>`)
    .join("");

  return htmlIcon(
    `<div class="absolute top-0 -translate-y-1/2 ${textWidth < 70 ? "px-1" : "px-1.5"} font-sans text-sm leading-4.75" style="left:${-width / 2}px;width:${width}px;color:${color}">${lines}</div>`,
  );
}

/** Whether 13px text fits: Hangul is as wide as it is high, the rest about half of that. */
export function textFits(text: string, width: number, fontScale: number) {
  const textWidth = [...text].reduce(
    (sum, character) => sum + (character > "\u1100" ? 13 : 7.5),
    0,
  );
  return (textWidth + 10) * fontScale <= width;
}

function labelColor(selected: boolean) {
  return selected
    ? "border-map-selected bg-map-selected text-white"
    : "border-input bg-white text-foreground";
}

/** An icon without a size of its own: the HTML is placed around the point with CSS. */
function htmlIcon(html: string) {
  return divIcon({ className: "", html, iconAnchor: [0, 0], iconSize: [0, 0] });
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
