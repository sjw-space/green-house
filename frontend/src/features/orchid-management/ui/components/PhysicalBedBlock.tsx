"use client";

import { inPairs } from "@/entities/farm/ui/FarmBedNavigation";
import type { PhysicalBed } from "@/entities/farm/types";
import { cn } from "@/shared/lib/cn";
import type { MapClick } from "../../lib/selectionPath";
import type { MapCellRangePick, OrchidSelection } from "../../model/types";
import { resolvePositionUnitCount } from "../../lib/bedLayoutUtils";
import BedZoneBlock from "./BedZoneBlock";

export default function PhysicalBedBlock({
  bed,
  layoutMaxPosition,
  distinguishVarietyColors,
  filteredOrchidGroupIds,
  multiSelectEnabled,
  selectedOrchidGroupIds,
  selection,
  showScale,
  cellRangePick,
  onPickCellRange,
  onClickEmptyCell,
  onSelectBedZone,
  onSelectPhysicalBed,
  onSelectOrchidGroup,
}: {
  bed: PhysicalBed;
  layoutMaxPosition: number | null;
  distinguishVarietyColors: boolean;
  filteredOrchidGroupIds: Set<number>;
  multiSelectEnabled: boolean;
  selectedOrchidGroupIds: Set<number>;
  selection: OrchidSelection | null;
  showScale: boolean;
  cellRangePick: MapCellRangePick;
  onPickCellRange: (bedZoneId: number, cell: number) => void;
  onClickEmptyCell: (bedZoneId: number, click: MapClick) => void;
  onSelectBedZone: (bedZoneId: number) => void;
  onSelectPhysicalBed: (physicalBedId: number) => void;
  onSelectOrchidGroup: (orchidGroupId: number, click: MapClick) => void;
}) {
  const maxCell = bed.positionUnitCount
    ? resolvePositionUnitCount(bed.positionUnitCount)
    : 28;
  const layoutMaxCell = Math.max(maxCell, layoutMaxPosition ?? maxCell);
  // A shorter bed beside a longer one takes up only its share of the height.
  const placementHeight = `${(maxCell / layoutMaxCell) * 100}%`;
  const bedSelected =
    !multiSelectEnabled &&
    selection?.type === "PHYSICAL_BED" &&
    selection.physicalBedId === bed.id;
  const houseSelected =
    !multiSelectEnabled &&
    selection?.type === "HOUSE" &&
    selection.houseId === bed.houseId;

  return (
    <div
      data-testid={`physical-bed-${bed.id}`}
      className="flex h-full min-h-0 flex-col"
    >
      {/* Phones name the bed above the map. */}
      <div className={cn("shrink-0 max-lg:hidden", showScale && "pl-7.5")}>
        <button
          type="button"
          data-testid={`bed-name-${bed.id}`}
          aria-pressed={bedSelected || houseSelected}
          className={cn(
            "h-8 w-full truncate rounded-sm px-2 text-sm font-semibold text-foreground outline-none hover:bg-panel focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset",
            (bedSelected || houseSelected) &&
              "bg-map-selected-soft hover:bg-map-selected-soft",
          )}
          onClick={() => {
            if (!cellRangePick.active) onSelectPhysicalBed(bed.id);
          }}
        >
          {bed.houseNumber}동 {bed.number}다이
        </button>
      </div>
      {inPairs(bed.bedZones).map((zones, pair) => (
        <div key={pair} className="flex min-h-0 flex-1">
          {showScale ? (
            <div
              aria-hidden="true"
              className="flex w-7.5 shrink-0 flex-col pt-8 max-lg:w-6"
            >
              <div className="min-h-0 flex-1">
                <CellScale height={placementHeight} maxCell={maxCell} />
              </div>
            </div>
          ) : null}
          <div className="relative grid min-w-0 flex-1 grid-cols-2 gap-1.5">
            {zones.map((zone) => (
              <BedZoneBlock
                key={zone.id}
                distinguishVarietyColors={distinguishVarietyColors}
                filteredOrchidGroupIds={filteredOrchidGroupIds}
                maxCell={maxCell}
                layoutMaxCell={layoutMaxCell}
                placementHeight={placementHeight}
                cellRangePick={cellRangePick}
                zone={zone}
                selected={
                  !multiSelectEnabled &&
                  selection?.type === "BED_ZONE" &&
                  selection.bedZoneId === zone.id
                }
                selectedOrchidGroupId={
                  selection?.type === "ORCHID_GROUP"
                    ? selection.orchidGroupId
                    : null
                }
                multiSelectEnabled={multiSelectEnabled}
                selectedOrchidGroupIds={selectedOrchidGroupIds}
                onPickCellRange={onPickCellRange}
                onClickEmptyCell={onClickEmptyCell}
                onSelectBedZone={onSelectBedZone}
                onSelectOrchidGroup={onSelectOrchidGroup}
              />
            ))}
            {bedSelected ? (
              <div className="pointer-events-none absolute inset-x-0 top-8 bottom-0 z-20">
                <div
                  className="border-2 border-map-selected"
                  style={{ height: placementHeight }}
                />
              </div>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}

/** The cell numbers, once per bed: its zones have the same cells. */
function CellScale({ height, maxCell }: { height: string; maxCell: number }) {
  return (
    <div
      className="grid text-meta leading-none text-muted-foreground tabular-nums"
      style={{
        gridTemplateRows: `repeat(${maxCell}, minmax(0, 1fr))`,
        height,
      }}
    >
      {Array.from({ length: maxCell }, (_, index) => maxCell - index).map(
        (cell) => (
          <div
            key={cell}
            className="flex min-h-0 items-center justify-end pr-1.5"
          >
            {/* 20 right below 21 would run into it. */}
            {cell === maxCell || (cell % 5 === 0 && maxCell - cell > 1)
              ? cell
              : null}
          </div>
        ),
      )}
    </div>
  );
}
