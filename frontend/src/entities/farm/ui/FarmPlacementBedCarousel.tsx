"use client";

import type { BedZone, OrchidGroup } from "@/entities/farm/types";
import type { FarmPlacementReference } from "@/entities/farm/model/placement";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/shared/lib/cn";
import { scrollToMiddle } from "@/shared/lib/scrollToMiddle";
import { CellScale, bedGridClassName, inPairs } from "./FarmBedNavigation";
import type { FarmBedCarousel, FarmBedOrder } from "./useFarmBedCarousel";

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
  /** Phones: the bed to show first. */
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
    emblaApi.scrollTo(initialBedIndex, true);
    // Cell 1 is at the bottom of the list: bring the picked or source cells into view.
    scrollToMiddle(
      rootRef.current?.querySelector(
        `[data-zone-id="${initialBedZoneId}"] [data-initial-cell]`,
      ),
    );
  }, [emblaApi, initialBedIndex, initialBedZoneId]);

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
  const kinds = new Set(referencePlacements.map((item) => item.kind));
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
      {hasSource || kinds.has("SOURCE") ? (
        <Legend color="border border-input bg-[#fff1b8]" label="원본 위치" />
      ) : null}
      {kinds.has("RESULT") ? (
        <Legend color="border border-input bg-[#dcecff]" label="다른 결과" />
      ) : null}
      {kinds.has("OTHER_VARIETY_SOURCE") ? (
        <Legend
          color="border border-input bg-[#ffe3d8]"
          label="다른 품종 원본"
        />
      ) : null}
      {kinds.has("OTHER_VARIETY_RESULT") ? (
        <Legend
          color="border border-input bg-[#f1e8ff]"
          label="다른 품종 결과"
        />
      ) : null}
      {kinds.has("SAVED_RESULT") ? (
        <Legend
          color="border border-input bg-[#e8f3df]"
          label="다른 회차 결과"
        />
      ) : null}
      <Legend color="border border-input bg-neutral-soft" label="사용 중" />
      <Legend color="border border-input bg-white" label="빈 칸" />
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
  const occupiedCells = buildOccupiedCells(
    zone.orchidGroups,
    new Set([
      ...excludeOrchidGroupIds,
      ...hiddenOrchidGroupIds,
      ...(excludeOrchidGroupId == null ? [] : [excludeOrchidGroupId]),
    ]),
    referencePlacements,
    zone.id,
  );
  const referenceOrchidGroupIds = new Set([
    ...excludeOrchidGroupIds,
    ...(excludeOrchidGroupId == null ? [] : [excludeOrchidGroupId]),
  ]);
  const referenceCells = buildReferenceCells(
    zone.orchidGroups,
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
          const orchidGroup = findGroup(zone.orchidGroups, cell);
          const continuesOrchidGroup =
            !reference &&
            orchidGroup != null &&
            findGroup(zone.orchidGroups, cell - 1)?.id === orchidGroup.id;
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
            ? `${startsReference ? "border-t" : ""} ${!continuesReference ? "border-b" : ""} border-x ${
                reference.kind === "RESULT"
                  ? "border-[#b7cde3]"
                  : reference.kind === "OTHER_VARIETY_SOURCE"
                    ? "border-[#e8b7a5]"
                    : reference.kind === "OTHER_VARIETY_RESULT"
                      ? "border-[#cbb7e8]"
                      : reference.kind === "SAVED_RESULT"
                        ? "border-[#b8cda9]"
                        : "border-[#e8d98b]"
              }`
            : "";
          const cellLabel = reference
            ? startsReference
              ? `${referencePrefix(reference.kind)} · ${reference.label}`
              : ""
            : occupied
              ? startsOrchidGroup
                ? formatGroupLabel(orchidGroup)
                : ""
              : "빈 칸";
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
                    findGroup(zone.orchidGroups, selectedCell)?.id ===
                    orchidGroup.id,
                ));

          return (
            <button
              key={cell}
              aria-label={`${zone.name} ${cell}칸${cellLabel ? ` ${cellLabel}` : ""}`}
              aria-pressed={cellSelected}
              data-initial-cell={
                cellSelected || startsReference ? "" : undefined
              }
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
                        ? REFERENCE_CELL[reference.kind]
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
              {reference || occupied ? (
                <OverflowMarquee animate={selectedBlock} label={cellLabel} />
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const REFERENCE_CELL = {
  SOURCE: "bg-[#fff1b8] text-[#6f5700] hover:bg-[#ffe99a]",
  RESULT: "bg-[#dcecff] text-[#20518f] hover:bg-[#c7e0ff]",
  OTHER_VARIETY_SOURCE: "bg-[#ffe3d8] text-[#8a3d24] hover:bg-[#ffd4c4]",
  OTHER_VARIETY_RESULT: "bg-[#f1e8ff] text-[#68429b] hover:bg-[#e5d6fa]",
  SAVED_RESULT: "bg-[#e8f3df] text-[#2f6334] hover:bg-[#d9ebca]",
} satisfies Record<FarmPlacementReference["kind"], string>;

function OverflowMarquee({
  animate,
  label,
}: {
  animate: boolean;
  label: string;
}) {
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
  }, [label]);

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

function referencePrefix(kind: FarmPlacementReference["kind"]) {
  if (kind === "SOURCE") return "원본";
  if (kind === "OTHER_VARIETY_SOURCE") return "다른 품종 원본";
  if (kind === "OTHER_VARIETY_RESULT") return "다른 품종";
  if (kind === "SAVED_RESULT") return "다른 회차";
  return "결과";
}

export function formatCells(startCell: number, endCell: number) {
  return startCell === endCell ? `${startCell}칸` : `${startCell}–${endCell}칸`;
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
        (reference.kind === "RESULT" ||
          reference.kind === "OTHER_VARIETY_SOURCE" ||
          reference.kind === "OTHER_VARIETY_RESULT" ||
          reference.kind === "SAVED_RESULT") &&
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
    const label = `${group.varietyName} ${group.quantity.toLocaleString()}분`;
    for (let cell = startCell; cell <= endCell; cell += 1) {
      cells.set(cell, {
        bedZoneId: group.bedZoneId,
        startCell,
        endCell,
        startPosition: group.startPosition,
        endPosition: group.endPosition,
        kind: "SOURCE",
        label,
      });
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

function formatGroupLabel(group: OrchidGroup | null | undefined) {
  return group
    ? `${group.varietyName} ${group.quantity.toLocaleString()}분`
    : "";
}
