"use client";

import { Fragment, memo, type MouseEvent } from "react";
import {
  getOrchidVarietyColor,
  getTextColorForHex,
} from "@/entities/farm/orchidColors";
import type { OrchidGroup } from "@/entities/farm/types";

function OrchidGroupBlock({
  distinguishVarietyColors,
  heightPx,
  muted,
  orchidGroup,
  orchidGroupId,
  positionLabel,
  selected,
  onSelect,
}: {
  distinguishVarietyColors: boolean;
  heightPx: number;
  muted: boolean;
  orchidGroup: OrchidGroup;
  orchidGroupId: number;
  positionLabel: string | null;
  selected: boolean;
  onSelect: (orchidGroupId: number) => void;
}) {
  const warning = orchidGroup.statusCategory !== "NORMAL";
  const density = resolveDensity(heightPx);
  const varietyColor =
    distinguishVarietyColors && !muted && !selected
      ? getOrchidVarietyColor(orchidGroup)
      : null;
  const textColor = varietyColor
    ? getTextColorForHex(varietyColor.fill)
    : undefined;
  const titleTextClass = varietyColor ? "text-inherit" : "text-[#1e2b21]";
  const detailTextClass = varietyColor
    ? "text-inherit opacity-80"
    : "text-[#435047]";
  const details = [
    orchidGroup.ageYear ? `${orchidGroup.ageYear}년생` : null,
    orchidGroup.potSize,
    positionLabel,
  ].filter(Boolean);

  // Click only: a pointerup also fires when a swipe between beds ends on this block.
  function handleClick(event: MouseEvent<HTMLDivElement>) {
    event.stopPropagation();
    if (muted) {
      return;
    }
    onSelect(orchidGroupId);
  }

  return (
    <div
      data-testid={`orchid-group-${orchidGroup.id}`}
      className={`h-full w-full min-w-0 touch-manipulation overflow-hidden border transition ${
        varietyColor
          ? "hover:brightness-95"
          : selected
            ? "border-[#246df2] bg-[#dcecff]"
            : muted
              ? "border-[#d6d8d4] bg-border-subtle text-[#8a928a] opacity-80"
              : "border-[#c8ddc2] bg-[#e4f2d8] hover:border-primary"
      } ${selected ? "ring-1 ring-[#246df2]/20" : ""} ${
        muted ? "cursor-default" : "cursor-pointer"
      }`}
      onClick={handleClick}
      role="button"
      style={
        varietyColor
          ? {
              backgroundColor: varietyColor.fill,
              borderColor: varietyColor.border,
              color: textColor,
            }
          : undefined
      }
      tabIndex={0}
    >
      <div className={`flex h-full min-w-0 flex-col ${paddingClass(density)}`}>
        {density === "dot" ? (
          <div className="flex h-full items-center justify-end px-1">
            {warning || muted ? (
              <span
                className={`inline-block h-2 w-2 rounded-full ${
                  muted ? "bg-[#9aa39a]" : "bg-[#f59e0b]"
                }`}
              />
            ) : null}
          </div>
        ) : density === "tiny" ? (
          <div className="flex h-full min-w-0 items-center gap-2">
            <p
              className={`min-w-0 flex-1 truncate text-sm font-bold ${titleTextClass}`}
            >
              {orchidGroup.varietyName}
            </p>
            <p className={`shrink-0 text-xs font-bold ${titleTextClass}`}>
              {orchidGroup.quantity}분
            </p>
            {warning || muted ? (
              <span
                className={`inline-block h-2 w-2 rounded-full ${
                  muted ? "bg-[#9aa39a]" : "bg-[#f59e0b]"
                }`}
              />
            ) : null}
          </div>
        ) : (
          <>
            <div className="flex min-w-0 items-start justify-between gap-2">
              <p
                className={`min-w-0 truncate text-sm font-bold ${titleTextClass}`}
              >
                {orchidGroup.varietyName}
              </p>
              {warning || muted ? (
                <span
                  className={`mt-0.5 inline-block h-2 w-2 rounded-full ${
                    muted ? "bg-[#9aa39a]" : "bg-[#f59e0b]"
                  }`}
                />
              ) : null}
            </div>
            <div className="mt-auto">
              <p className={`text-xs font-bold ${titleTextClass}`}>
                {orchidGroup.quantity}분
              </p>
              {details.length > 0 ? (
                <p className={`mt-1 text-xs ${detailTextClass}`}>
                  {details.map((detail, index) => (
                    <Fragment key={index}>
                      {index > 0 ? " / " : null}
                      <span className="max-lg:whitespace-nowrap">{detail}</span>
                    </Fragment>
                  ))}
                </p>
              ) : null}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default memo(OrchidGroupBlock);

function resolveDensity(heightPx: number) {
  if (heightPx < 16) {
    return "dot";
  }
  if (heightPx < 70) {
    return "tiny";
  }
  return "full";
}

function paddingClass(density: string) {
  switch (density) {
    case "dot":
      return "px-1 py-0";
    case "tiny":
      return "px-2 py-1";
    default:
      return "px-3 py-2";
  }
}
