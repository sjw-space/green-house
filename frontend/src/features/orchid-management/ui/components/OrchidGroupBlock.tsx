"use client";

import { memo, type CSSProperties, type MouseEvent } from "react";
import {
  formatOrchidSpec,
  ORCHID_BLOCK_COLORS,
  ORCHID_STATUS_TEXT_COLORS,
  orchidBlockLines,
} from "@/entities/farm/orchidBlock";
import {
  getOrchidVarietyColor,
  getTextColorForHex,
} from "@/entities/farm/orchidColors";
import type { OrchidGroup } from "@/entities/farm/types";
import { cn } from "@/shared/lib/cn";
import type { MapClick } from "../../lib/selectionPath";

/**
 * The text that fits is chosen from the height here and from the width in CSS: 8.125rem is
 * `WIDE_BLOCK_PX` (docs/05-ui-guide.md).
 */
function OrchidGroupBlock({
  distinguishVarietyColors,
  heightPx,
  muted,
  orchidGroup,
  positionLabel,
  selected,
  onSelect,
}: {
  distinguishVarietyColors: boolean;
  heightPx: number;
  /** Not among the results of a search: cannot be picked. */
  muted: boolean;
  orchidGroup: OrchidGroup;
  positionLabel: string | null;
  selected: boolean;
  onSelect: (orchidGroupId: number, click: MapClick) => void;
}) {
  const lines = orchidBlockLines(heightPx);
  const quantity = `${orchidGroup.quantity.toLocaleString("ko-KR")}분`;
  const spec = formatOrchidSpec(orchidGroup);
  const varietyColor =
    distinguishVarietyColors && !muted && !selected
      ? getOrchidVarietyColor(orchidGroup)
      : null;
  const blockColor =
    ORCHID_BLOCK_COLORS[
      selected ? "SELECTED" : muted ? "MUTED" : orchidGroup.statusCategory
    ];
  const style: CSSProperties = varietyColor
    ? {
        backgroundColor: varietyColor.fill,
        borderColor: varietyColor.border,
        color: getTextColorForHex(varietyColor.fill),
      }
    : { backgroundColor: blockColor.fill, borderColor: blockColor.border };
  const detailClass = cn(
    "truncate text-meta leading-5",
    !varietyColor && !muted && "text-foreground-subtle",
  );
  const status =
    orchidGroup.statusCategory === "NORMAL" ? null : (
      <span
        className="shrink-0 text-meta font-semibold"
        style={
          varietyColor
            ? undefined
            : { color: ORCHID_STATUS_TEXT_COLORS[orchidGroup.statusCategory] }
        }
      >
        {orchidGroup.status}
      </span>
    );

  // Click only: a pointerup also fires when a swipe between beds ends on this block.
  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    if (!muted) onSelect(orchidGroup.id, event);
  }

  return (
    <button
      type="button"
      data-testid={`orchid-group-${orchidGroup.id}`}
      aria-disabled={muted || undefined}
      aria-pressed={selected}
      title={[
        orchidGroup.varietyName,
        quantity,
        spec,
        positionLabel,
        orchidGroup.status,
      ]
        .filter(Boolean)
        .join(" · ")}
      className={cn(
        "@container flex h-full w-full min-w-0 touch-manipulation flex-col overflow-hidden border text-left text-sm leading-5 text-foreground outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
        selected && "ring-1 ring-map-selected ring-inset",
        muted ? "cursor-default text-muted-foreground" : "cursor-pointer",
        !muted && !selected && "hover:brightness-97",
        lines <= 1 ? "justify-center" : "justify-start",
      )}
      style={style}
      onClick={handleClick}
    >
      {lines === 0 ? null : (
        <span
          className={cn(
            "block w-full min-w-0 px-1.5 @min-[8.125rem]:px-2",
            lines >= 3 && "pt-1",
          )}
        >
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="min-w-0 flex-1 truncate font-semibold">
              {orchidGroup.varietyName}
            </span>
            {lines === 1 ? (
              <span
                className={cn(
                  "hidden shrink-0 font-semibold",
                  // The name comes first: with a status next to it, it needs more room.
                  status ? "@min-[11rem]:inline" : "@min-[8.125rem]:inline",
                )}
              >
                {quantity}
              </span>
            ) : null}
            {status}
          </span>
          {lines >= 2 ? (
            <span className="flex min-w-0 items-baseline gap-1.5">
              <span className="shrink-0 font-semibold">{quantity}</span>
              <span className={cn(detailClass, "hidden @min-[8.125rem]:block")}>
                {spec}
              </span>
            </span>
          ) : null}
          {lines >= 3 && spec ? (
            <span className={cn(detailClass, "block @min-[8.125rem]:hidden")}>
              {spec}
            </span>
          ) : null}
          {lines >= 3 && positionLabel ? (
            <span
              className={cn(
                detailClass,
                "block",
                lines === 3 && spec && "hidden @min-[8.125rem]:block",
              )}
            >
              {positionLabel}
            </span>
          ) : null}
        </span>
      )}
    </button>
  );
}

export default memo(OrchidGroupBlock);
