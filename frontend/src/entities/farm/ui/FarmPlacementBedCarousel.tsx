"use client";

import type { BedZone, OrchidGroup } from "@/entities/farm/types";
import {
  blocksPlacement,
  formatCells,
  formatGroupName,
  isHeldByWork,
  referenceLabel,
  type FarmPlacementReference,
} from "@/entities/farm/model/placement";
import { bedPageStart } from "@/entities/farm/model/bedPage";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/shared/lib/cn";
import { scrollToMiddle } from "@/shared/lib/scrollToMiddle";
import { CellScale, bedGridClassName, inPairs } from "./FarmBedNavigation";
import {
  visibleBedCount,
  type FarmBedCarousel,
  type FarmBedOrder,
} from "./useFarmBedCarousel";

export function FarmPlacementBedCarousel({
  carousel,
  overlapping,
  bedOrder,
  bedsById,
  excludeOrchidGroupId,
  excludeOrchidGroupIds,
  hiddenOrchidGroupIds,
  referencePlacements,
  initialBedZoneId = null,
  selectedBedZoneId,
  selectedCells,
  onViewportIndexChange,
  onSelectCell,
}: {
  carousel: FarmBedCarousel;
  /** The picked cells are in use. */
  overlapping: boolean;
  bedOrder: FarmBedOrder;
  bedsById: Map<number, import("../types").PhysicalBed>;
  excludeOrchidGroupId: number | null;
  excludeOrchidGroupIds: number[];
  hiddenOrchidGroupIds: number[];
  referencePlacements: FarmPlacementReference[];
  /** The zone to show first: the picked one, or on phones the source. */
  initialBedZoneId?: number | null;
  selectedBedZoneId: number | null;
  selectedCells: Set<number>;
  onViewportIndexChange: (index: number) => void;
  onSelectCell: (bedZoneId: number, cell: number) => void;
}) {
  const selectedBedIndex = bedOrder.findIndex(({ id }) =>
    bedsById.get(id)?.bedZones.some((zone) => zone.id === selectedBedZoneId),
  );
  const { api: emblaApi, viewportRef } = carousel;

  useEffect(() => {
    if (selectedBedIndex >= 0) onViewportIndexChange(selectedBedIndex);
  }, [onViewportIndexChange, selectedBedIndex]);

  const rootRef = useRef<HTMLDivElement>(null);
  const shownInitialBed = useRef(false);
  const initialBedIndex = bedOrder.findIndex(({ id }) =>
    bedsById.get(id)?.bedZones.some((zone) => zone.id === initialBedZoneId),
  );
  useEffect(() => {
    if (!emblaApi || initialBedIndex < 0 || shownInitialBed.current) return;
    shownInitialBed.current = true;
    // The carousel still counts the beds from before they loaded: this runs before its own effect.
    emblaApi.reInit();
    emblaApi.scrollTo(
      bedPageStart(bedOrder, initialBedIndex, visibleBedCount(emblaApi)),
      true,
    );
    // Cell 1 is at the bottom of the list: bring the picked or source cells into view.
    const zone = rootRef.current?.querySelector(
      `[data-zone-id="${initialBedZoneId}"]`,
    );
    scrollToMiddle(
      zone?.querySelector('[aria-pressed="true"]') ??
        zone?.querySelector("[data-source-start]"),
    );
  }, [bedOrder, emblaApi, initialBedIndex, initialBedZoneId]);

  return (
    <div ref={rootRef}>
      <div ref={viewportRef} className="overflow-hidden">
        <div className="-ml-5 flex touch-pan-y">
          {bedOrder.map((bedOrderItem) => {
            const bed = bedsById.get(bedOrderItem.id);
            const maxCell = Math.max(
              1,
              Math.floor(bed?.positionUnitCount ?? 28),
            );
            return (
              <section
                key={bedOrderItem.id}
                className="min-w-0 shrink-0 basis-full pl-5 md:basis-1/2 xl:basis-1/3"
              >
                <div className="flex justify-between pl-9 leading-5 max-lg:hidden">
                  <h4 className="text-sm leading-5 font-semibold text-foreground">
                    {bedOrderItem.houseNumber}동 {bedOrderItem.number}다이
                  </h4>
                  <span className="text-meta text-label">
                    {bed ? `${maxCell}칸` : "불러오는 중"}
                  </span>
                </div>
                {bed ? (
                  inPairs(bed.bedZones).map((zones, pair) => (
                    <div
                      key={zones[0].id}
                      className={cn(bedGridClassName, pair > 0 && "mt-2")}
                    >
                      <div className="pt-5 max-lg:pt-7">
                        <CellScale maxCell={maxCell} />
                      </div>
                      {zones.map((zone) => (
                        <ZonePreview
                          key={zone.id}
                          excludeOrchidGroupId={excludeOrchidGroupId}
                          excludeOrchidGroupIds={excludeOrchidGroupIds}
                          hiddenOrchidGroupIds={hiddenOrchidGroupIds}
                          maxCell={maxCell}
                          overlapping={overlapping}
                          referencePlacements={referencePlacements}
                          selected={selectedBedZoneId === zone.id}
                          selectedCells={selectedCells}
                          zone={zone}
                          onSelectCell={(cell) => onSelectCell(zone.id, cell)}
                        />
                      ))}
                    </div>
                  ))
                ) : (
                  <div className="mt-5 ml-7 min-h-40 bg-neutral-soft" />
                )}
              </section>
            );
          })}
          {Array.from({ length: 2 }, (_, index) => (
            <div
              aria-hidden="true"
              className="min-w-0 shrink-0 basis-full pl-5 md:basis-1/2 xl:basis-1/3"
              key={`end-placeholder-${index}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/** What the colours mean: only those that this window uses. */
export function PlacementLegend({
  className,
  hasSource,
  referencePlacements,
}: {
  className?: string;
  hasSource: boolean;
  referencePlacements: FarmPlacementReference[];
}) {
  const has = (test: (reference: FarmPlacementReference) => boolean) =>
    referencePlacements.some(test);
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-3.5 gap-y-1 text-meta text-label",
        className,
      )}
    >
      <Legend
        color="border-2 border-map-selected bg-map-selected-soft"
        label="선택"
      />
      <Legend color="border border-input bg-white" label="빈 칸" />
      {has(({ kind }) => kind === "SOURCE") ? (
        <Legend
          color="border border-dashed border-foreground bg-white"
          label="원본 (놓을 수 있음)"
        />
      ) : hasSource ? (
        <Legend
          color="border border-dashed border-foreground bg-white"
          label="원본"
        />
      ) : null}
      {has(isHeldByWork) ? (
        <Legend
          color="border border-map-held bg-map-held-soft"
          label="이번 작업에서 잡은 자리 (고치면 비움)"
        />
      ) : null}
      <Legend
        color="border border-input bg-neutral-soft"
        label="이미 있는 묶음"
      />
    </div>
  );
}

function ZonePreview({
  excludeOrchidGroupId,
  excludeOrchidGroupIds,
  hiddenOrchidGroupIds,
  maxCell,
  overlapping,
  referencePlacements,
  selected,
  selectedCells,
  zone,
  onSelectCell,
}: {
  excludeOrchidGroupId: number | null;
  excludeOrchidGroupIds: number[];
  hiddenOrchidGroupIds: number[];
  maxCell: number;
  overlapping: boolean;
  referencePlacements: FarmPlacementReference[];
  selected: boolean;
  selectedCells: Set<number>;
  zone: BedZone;
  onSelectCell: (cell: number) => void;
}) {
  const cells = Array.from({ length: maxCell }, (_, index) => maxCell - index);
  const orchidGroups = zone.orchidGroups.filter(
    (group) => !hiddenOrchidGroupIds.includes(group.id),
  );
  const referenceOrchidGroupIds = new Set([
    ...excludeOrchidGroupIds,
    ...(excludeOrchidGroupId == null ? [] : [excludeOrchidGroupId]),
  ]);
  const occupiedCells = buildOccupiedCells(
    orchidGroups,
    referenceOrchidGroupIds,
    referencePlacements,
    zone.id,
  );
  const referenceCells = buildReferenceCells(
    orchidGroups,
    referenceOrchidGroupIds,
    referencePlacements,
    zone.id,
  );

  const firstPicked = Math.min(...selectedCells);
  const lastPicked = Math.max(...selectedCells);

  return (
    <div data-zone-id={zone.id} className="group/zone min-w-0">
      <p
        className={cn(
          "truncate px-2 text-meta leading-5 text-foreground max-lg:px-1.5 max-lg:leading-7",
          selected && "bg-map-selected-soft",
        )}
      >
        {zone.name}{" "}
        <span className="text-label">{zone.orchidGroups.length}묶음</span>
      </p>
      <div className="border-y border-l border-border group-last/zone:border-r">
        {cells.map((cell) => {
          const occupied = occupiedCells.has(cell);
          const reference = referenceCells.get(cell);
          const cellSelected = selected && selectedCells.has(cell);
          const lastCell = cell === 1;
          const orchidGroup = findGroup(orchidGroups, cell);
          const continuesOrchidGroup =
            !reference &&
            orchidGroup != null &&
            findGroup(orchidGroups, cell - 1)?.id === orchidGroup.id;
          const startsOrchidGroup =
            !reference &&
            orchidGroup != null &&
            Math.ceil(orchidGroup.endPosition ?? 0) === cell;
          const continuesReference =
            reference != null && referenceCells.get(cell - 1) === reference;
          const startsReference =
            reference != null && reference.endCell === cell;
          const hasBottomBorder = !lastCell && !continuesOrchidGroup;
          const orchidGroupBorderClass =
            !reference && orchidGroup != null
              ? `${startsOrchidGroup ? "border-t" : ""} ${!continuesOrchidGroup ? "border-b" : ""} border-x border-border`
              : hasBottomBorder
                ? "border-b border-border-subtle"
                : "";
          const referenceBorderClass = reference
            ? `${startsReference ? "border-t" : ""} ${!continuesReference ? "border-b" : ""} border-x`
            : "";
          const cellLabel = reference
            ? startsReference
              ? referenceLabel(reference)
              : null
            : startsOrchidGroup
              ? {
                  title: "",
                  detail: formatGroupName(
                    orchidGroup.varietyName,
                    orchidGroup.quantity,
                  ),
                }
              : null;
          const spokenLabel = cellLabel
            ? ` ${cellLabel.title} ${cellLabel.detail}`.replace("  ", " ")
            : reference || occupied
              ? ""
              : " 빈 칸";
          const selectedBlock =
            selected &&
            (reference
              ? [...selectedCells].some(
                  (selectedCell) =>
                    selectedCell >= reference.startCell &&
                    selectedCell <= reference.endCell,
                )
              : orchidGroup != null &&
                [...selectedCells].some(
                  (selectedCell) =>
                    findGroup(orchidGroups, selectedCell)?.id ===
                    orchidGroup.id,
                ));

          return (
            <button
              key={cell}
              aria-label={`${zone.name} ${cell}칸${spokenLabel}`}
              aria-pressed={cellSelected}
              data-source-start={startsReference ? "" : undefined}
              className={cn(
                "flex h-5 w-full min-w-0 items-center gap-1.5 px-2 text-left text-meta leading-4 max-lg:h-8 max-lg:px-1.5",
                cellSelected
                  ? [
                      "border-x-2 px-1.5 text-foreground max-lg:px-1",
                      cell === lastPicked && "border-t-2",
                      cell === firstPicked && "border-b-2",
                      overlapping
                        ? "border-destructive bg-destructive-soft"
                        : "border-map-selected bg-map-selected-soft",
                    ]
                  : [
                      referenceBorderClass || orchidGroupBorderClass,
                      reference
                        ? referenceCellClass(reference)
                        : occupied
                          ? "bg-neutral-soft text-label"
                          : "bg-white hover:bg-map-selected-soft",
                    ],
              )}
              type="button"
              onClick={() => onSelectCell(cell)}
            >
              {cellSelected && cell === lastPicked ? (
                <span className="shrink-0 font-semibold">
                  {formatCells(firstPicked, lastPicked)}
                </span>
              ) : null}
              {cellLabel ? (
                <OverflowMarquee animate={selectedBlock} {...cellLabel} />
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function referenceCellClass(reference: FarmPlacementReference) {
  if (!blocksPlacement(reference)) {
    return "border-dashed border-foreground bg-white text-foreground hover:bg-map-selected-soft";
  }
  return isHeldByWork(reference)
    ? "border-map-held bg-map-held-soft text-foreground"
    : "border-border bg-neutral-soft text-label";
}

function OverflowMarquee({
  animate,
  title,
  detail,
}: {
  animate: boolean;
  title: string;
  detail: string;
}) {
  const label = (
    <>
      {title ? <span className="font-semibold">{title} </span> : null}
      {detail}
    </>
  );
  const containerRef = useRef<HTMLSpanElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const [overflowing, setOverflowing] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    const content = labelRef.current;
    if (!container || !content) return;

    const updateOverflow = () => {
      setOverflowing(
        content.getBoundingClientRect().width > container.clientWidth,
      );
    };
    updateOverflow();
    const observer = new ResizeObserver(updateOverflow);
    observer.observe(container);
    return () => observer.disconnect();
  }, [title, detail]);

  return (
    <span
      ref={containerRef}
      className="placement-marquee relative block min-w-0 flex-1 overflow-hidden"
    >
      <span
        ref={labelRef}
        className="pointer-events-none invisible absolute whitespace-nowrap"
      >
        {label}
      </span>
      {overflowing && animate ? (
        <span
          className="placement-marquee-track inline-flex min-w-max gap-8 whitespace-nowrap"
          style={{ animation: "placement-marquee 6s linear infinite" }}
        >
          <span>{label}</span>
          <span aria-hidden="true">{label}</span>
        </span>
      ) : (
        <span className="block truncate">{label}</span>
      )}
    </span>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span aria-hidden="true" className={cn("size-3.5", color)} />
      {label}
    </span>
  );
}

export function buildCellSet(startCell: number, endCell: number) {
  const cells = new Set<number>();
  for (let cell = startCell; cell <= endCell; cell += 1) {
    cells.add(cell);
  }
  return cells;
}

export function buildOccupiedCells(
  orchidGroups: OrchidGroup[],
  excludeOrchidGroupIds: Set<number>,
  referencePlacements: FarmPlacementReference[] = [],
  bedZoneId: number | null = null,
) {
  const cells = new Set<number>();
  orchidGroups.forEach((group) => {
    if (excludeOrchidGroupIds.has(group.id)) {
      return;
    }
    if (group.startPosition == null || group.endPosition == null) {
      return;
    }
    const startCell = Math.floor(group.startPosition) + 1;
    const endCell = Math.ceil(group.endPosition);
    for (let cell = startCell; cell <= endCell; cell += 1) {
      cells.add(cell);
    }
  });
  referencePlacements
    .filter(
      (reference) =>
        blocksPlacement(reference) &&
        (bedZoneId == null || reference.bedZoneId === bedZoneId),
    )
    .forEach((reference) => {
      for (
        let cell = reference.startCell;
        cell <= reference.endCell;
        cell += 1
      ) {
        cells.add(cell);
      }
    });
  return cells;
}

function buildReferenceCells(
  orchidGroups: OrchidGroup[],
  referenceOrchidGroupIds: Set<number>,
  referencePlacements: FarmPlacementReference[] = [],
  bedZoneId: number | null = null,
) {
  const cells = new Map<number, FarmPlacementReference>();
  orchidGroups.forEach((group) => {
    if (
      !referenceOrchidGroupIds.has(group.id) ||
      group.startPosition == null ||
      group.endPosition == null
    ) {
      return;
    }
    const startCell = Math.floor(group.startPosition) + 1;
    const endCell = Math.ceil(group.endPosition);
    const source: FarmPlacementReference = {
      bedZoneId: group.bedZoneId,
      startCell,
      endCell,
      kind: "SOURCE",
      varietyName: group.varietyName,
      quantity: group.quantity,
    };
    for (let cell = startCell; cell <= endCell; cell += 1) {
      cells.set(cell, source);
    }
  });
  referencePlacements.forEach((reference) => {
    if (bedZoneId != null && reference.bedZoneId !== bedZoneId) return;
    for (let cell = reference.startCell; cell <= reference.endCell; cell += 1) {
      cells.set(cell, reference);
    }
  });
  return cells;
}

function findGroup(
  orchidGroups: OrchidGroup[],
  cell: number,
  groupIds?: Set<number>,
) {
  return orchidGroups.find((item) => {
    if (groupIds && !groupIds.has(item.id)) {
      return false;
    }
    if (item.startPosition == null || item.endPosition == null) {
      return false;
    }
    return item.startPosition < cell && item.endPosition > cell - 1;
  });
}
