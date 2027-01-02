"use client";

import { useCallback, useState } from "react";
import type { BedZone } from "@/entities/farm/types";
import { cn } from "@/shared/lib/cn";
import type { MapClick } from "../../lib/selectionPath";
import type { MapCellRangePick } from "../../model/types";
import {
  buildOccupiedCells,
  formatCellRange,
  resolveGroupCellRange,
} from "../../lib/orchidManagementUtils";
import OrchidGroupBlock from "./OrchidGroupBlock";

/** Until the real height is measured. */
const INITIAL_HEIGHT = 590;

export default function BedZoneBlock({
  maxCell,
  layoutMaxCell,
  placementHeight,
  distinguishVarietyColors,
  filteredOrchidGroupIds,
  cellRangePick,
  zone,
  selected,
  selectedOrchidGroupId,
  multiSelectEnabled,
  selectedOrchidGroupIds,
  onPickCellRange,
  onClickEmptyCell,
  onSelectBedZone,
  onSelectOrchidGroup,
}: {
  maxCell: number;
  layoutMaxCell: number;
  placementHeight: string;
  distinguishVarietyColors: boolean;
  filteredOrchidGroupIds: Set<number>;
  cellRangePick: MapCellRangePick;
  zone: BedZone;
  selected: boolean;
  selectedOrchidGroupId: number | null;
  multiSelectEnabled: boolean;
  selectedOrchidGroupIds: Set<number>;
  onPickCellRange: (bedZoneId: number, cell: number) => void;
  onClickEmptyCell: (bedZoneId: number, click: MapClick) => void;
  onSelectBedZone: (bedZoneId: number) => void;
  onSelectOrchidGroup: (orchidGroupId: number, click: MapClick) => void;
}) {
  const [measureRef, measuredHeight] = useTextScaledHeight();
  const textCellHeight = measuredHeight / layoutMaxCell;
  const cells = buildCells(maxCell);
  const canRestartPickInAnyZone =
    cellRangePick.active && cellRangePick.completed;
  const rangePickActive =
    cellRangePick.active &&
    (cellRangePick.targetBedZoneId == null ||
      canRestartPickInAnyZone ||
      cellRangePick.targetBedZoneId === zone.id);
  const pickedStartCell =
    cellRangePick.targetBedZoneId === zone.id ? cellRangePick.startCell : null;
  const pickedEndCell =
    cellRangePick.targetBedZoneId === zone.id ? cellRangePick.endCell : null;
  const pickedRange =
    pickedStartCell != null && pickedEndCell != null
      ? {
          start: Math.min(pickedStartCell, pickedEndCell),
          end: Math.max(pickedStartCell, pickedEndCell),
        }
      : null;
  const occupiedCells = buildOccupiedCells(
    zone.orchidGroups,
    cellRangePick.excludeOrchidGroupId,
    maxCell,
  );

  return (
    <div
      data-testid={`bed-zone-${zone.id}`}
      className="flex h-full min-h-0 min-w-0 flex-col"
    >
      <button
        type="button"
        data-testid={`zone-name-${zone.id}`}
        aria-pressed={selected}
        className={cn(
          "h-8 w-full shrink-0 truncate rounded-sm px-2 text-sm text-foreground outline-none hover:bg-panel focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset max-lg:px-0.5 max-lg:text-left max-lg:text-foreground-subtle",
          selected &&
            "bg-map-selected-soft font-semibold hover:bg-map-selected-soft",
        )}
        onClick={() => {
          if (!cellRangePick.active) onSelectBedZone(zone.id);
        }}
      >
        {zone.name}
      </button>
      <div ref={measureRef} className="min-h-0 flex-1">
        <div
          className={cn(
            "relative grid min-w-0 overflow-hidden border border-border bg-white",
            rangePickActive && "cursor-crosshair border-primary",
          )}
          style={{
            gridTemplateRows: `repeat(${maxCell}, minmax(0, 1fr))`,
            height: placementHeight,
          }}
          onClick={(event) => {
            if (!cellRangePick.active) onClickEmptyCell(zone.id, event);
          }}
        >
          {cells.map((cell) => {
            const selectedCell =
              pickedRange != null &&
              cell >= pickedRange.start &&
              cell <= pickedRange.end;
            const occupiedCell = occupiedCells.has(cell);
            const boundary = maxCell - cell + 1;
            const major = isScaleLabelCell(cell, maxCell);
            const cellClass = `z-0 border-t ${
              major ? "border-border" : "border-border-subtle"
            } ${
              selectedCell
                ? "bg-primary/20"
                : occupiedCell
                  ? "bg-border-subtle"
                  : "bg-transparent"
            }`;
            const cellStyle = {
              gridColumn: "1",
              gridRow: `${boundary} / ${boundary + 1}`,
            };

            return (
              <div
                key={cell}
                className={`${cellClass} appearance-none p-0 transition ${
                  rangePickActive ? "hover:bg-primary/15" : ""
                }`}
                style={cellStyle}
                onClick={(event) => {
                  if (!rangePickActive) {
                    return;
                  }
                  event.preventDefault();
                  event.stopPropagation();
                  const selectingStart =
                    cellRangePick.completed ||
                    pickedStartCell == null ||
                    (pickedEndCell != null &&
                      pickedStartCell !== pickedEndCell);
                  if (selectingStart && occupiedCells.has(cell)) {
                    return;
                  }
                  onPickCellRange(zone.id, cell);
                }}
              />
            );
          })}

          {rangePickActive && !pickedRange ? (
            <div className="pointer-events-none absolute inset-x-1 top-1 z-20 rounded-sm border border-primary bg-white px-1 py-1 text-center text-meta text-primary-strong">
              시작 칸을 선택하세요
            </div>
          ) : null}

          {zone.orchidGroups.map((orchidGroup) => {
            const matched = filteredOrchidGroupIds.has(orchidGroup.id);
            const range = resolveGroupCellRange({
              startPosition: orchidGroup.startPosition,
              endPosition: orchidGroup.endPosition,
              maxCell: maxCell,
            });
            const previewRange =
              cellRangePick.excludeOrchidGroupId === orchidGroup.id &&
              cellRangePick.targetBedZoneId === zone.id &&
              cellRangePick.startCell != null &&
              cellRangePick.endCell != null
                ? {
                    startCell: Math.min(
                      cellRangePick.startCell,
                      cellRangePick.endCell,
                    ),
                    endCell: Math.max(
                      cellRangePick.startCell,
                      cellRangePick.endCell,
                    ),
                  }
                : null;
            const previewMoved =
              previewRange != null &&
              (previewRange.startCell !== range.startCell ||
                previewRange.endCell !== range.endCell);
            const displayRange = previewMoved ? previewRange : range;
            const rangePickExcluded =
              cellRangePick.excludeOrchidGroupId === orchidGroup.id &&
              (rangePickActive || previewMoved);
            const gridRowStart = maxCell - displayRange.endCell + 1;
            const gridRowEnd = maxCell - displayRange.startCell + 2;
            const heightPx =
              (displayRange.endCell - displayRange.startCell + 1) *
              textCellHeight;

            return (
              <div
                key={orchidGroup.id}
                className={`z-10 min-h-0 min-w-0 pb-px ${
                  rangePickActive
                    ? "pointer-events-none"
                    : "pointer-events-auto"
                } ${rangePickExcluded ? "opacity-30" : ""} ${
                  rangePickExcluded ? "transition-opacity" : ""
                }`}
                style={{
                  gridRow: `${gridRowStart} / ${gridRowEnd}`,
                  gridColumn: "1",
                }}
              >
                <OrchidGroupBlock
                  distinguishVarietyColors={distinguishVarietyColors}
                  heightPx={heightPx}
                  muted={!matched}
                  orchidGroup={orchidGroup}
                  positionLabel={
                    previewMoved
                      ? `${displayRange.startCell}-${displayRange.endCell}칸`
                      : formatCellRange(orchidGroup)
                  }
                  selected={
                    multiSelectEnabled
                      ? selectedOrchidGroupIds.has(orchidGroup.id)
                      : selectedOrchidGroupId === orchidGroup.id
                  }
                  onSelect={onSelectOrchidGroup}
                />
              </div>
            );
          })}
          {selected ? (
            <div className="pointer-events-none absolute -inset-px z-20 border-2 border-map-selected" />
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** Height of an element in px at the normal text size: larger text leaves room for less. */
function useTextScaledHeight() {
  const [height, setHeight] = useState(INITIAL_HEIGHT);
  const ref = useCallback((element: HTMLDivElement | null) => {
    if (!element) return;
    const measure = () => {
      const rootFontSize = parseFloat(
        getComputedStyle(document.documentElement).fontSize,
      );
      if (element.clientHeight > 0)
        setHeight((element.clientHeight * 16) / (rootFontSize || 16));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, height] as const;
}

function buildCells(maxPosition: number) {
  return Array.from({ length: maxPosition }, (_, index) => maxPosition - index);
}

function isScaleLabelCell(cell: number, maxCell: number) {
  return cell === maxCell || cell % 5 === 0;
}
