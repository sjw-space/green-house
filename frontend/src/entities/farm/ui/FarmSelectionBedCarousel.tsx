"use client";

import { useEffect, useRef } from "react";
import type { BedZoneSide, OrchidGroup } from "@/entities/farm/types";
import { cn } from "@/shared/lib/cn";
import { scrollToMiddle } from "@/shared/lib/scrollToMiddle";
import { CellScale, bedGridClassName, inPairs } from "./FarmBedNavigation";
import { PhoneBedPager } from "./PhoneBedPager";
import {
  BedNode,
  ZoneNode,
  farmSelectionBedNode,
  selectionState,
} from "./farmSelectionTree";
import type { FarmBedCarousel, FarmBedOrder } from "./useFarmBedCarousel";
import { ORCHID_BLOCK_COLORS } from "../orchidBlock";

export function FarmSelectionBedCarousel({
  carousel,
  bedOrder,
  bedsById,
  selectedIds,
  visibleGroupIds,
  groupsById,
  houseNavigation,
  searchStops = null,
  onViewportIndexChange,
  onToggleGroups,
}: {
  carousel: FarmBedCarousel;
  bedOrder: FarmBedOrder;
  bedsById: Map<number, import("@/entities/farm/types").PhysicalBed>;
  selectedIds: Set<number>;
  visibleGroupIds: Set<number>;
  groupsById: Map<number, OrchidGroup>;
  houseNavigation: { houseId: number } | null;
  /** Phones while searching: indexes of the beds with results, the only ones to step through. */
  searchStops?: number[] | null;
  onViewportIndexChange: (index: number) => void;
  onToggleGroups: (groups: OrchidGroup[]) => void;
}) {
  const { api: emblaApi, activeIndex: activeBedIndex, viewportRef } = carousel;
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const pointerDraggedRef = useRef(false);
  const lastDragEndRef = useRef(0);

  useEffect(() => {
    if (!emblaApi || houseNavigation == null) return;
    const inHouse = (index: number) =>
      bedOrder[index]?.houseId === houseNavigation.houseId;
    const bedIndex =
      searchStops?.find(inHouse) ??
      bedOrder.findIndex((_, index) => inHouse(index));
    if (bedIndex >= 0) emblaApi.scrollTo(bedIndex);
  }, [bedOrder, emblaApi, houseNavigation, searchStops]);

  // Phones: a result can sit below the fold of its bed, so bring it into view once per stop.
  const carouselRef = useRef<HTMLDivElement>(null);
  const shownResultRef = useRef("");
  const activeBedId = bedOrder[activeBedIndex]?.id;
  const activeBedLoaded = activeBedId != null && bedsById.has(activeBedId);
  useEffect(() => {
    if (!searchStops?.includes(activeBedIndex)) {
      shownResultRef.current = "";
      return;
    }
    const key = `${activeBedId}:${searchStops.join()}`;
    if (!activeBedLoaded || shownResultRef.current === key) return;
    shownResultRef.current = key;
    scrollToMiddle(
      carouselRef.current?.querySelector(
        `[data-bed-id="${activeBedId}"] [data-group-start]`,
      ),
    );
  }, [activeBedId, activeBedIndex, activeBedLoaded, searchStops]);

  useEffect(() => {
    onViewportIndexChange(0);
  }, [onViewportIndexChange]);

  return (
    <div ref={carouselRef}>
      <div className="sticky -top-1.5 z-10 -mx-3 bg-white px-3 py-2 lg:hidden">
        <PhoneBedPager
          bedOrder={bedOrder}
          activeIndex={activeBedIndex}
          stops={searchStops}
          onSelectIndex={(index) => emblaApi?.scrollTo(index)}
        />
      </div>

      <div
        ref={viewportRef}
        className="overflow-hidden"
        data-testid="work-target-bed-carousel"
        onClickCapture={(event) => {
          if (Date.now() - lastDragEndRef.current < 400) {
            event.preventDefault();
            event.stopPropagation();
          }
        }}
        onPointerDownCapture={(event) => {
          pointerStartRef.current = { x: event.clientX, y: event.clientY };
          pointerDraggedRef.current = false;
        }}
        onPointerMoveCapture={(event) => {
          const start = pointerStartRef.current;
          if (
            start &&
            Math.hypot(event.clientX - start.x, event.clientY - start.y) > 6
          ) {
            pointerDraggedRef.current = true;
          }
        }}
        onPointerUpCapture={() => {
          if (pointerDraggedRef.current) lastDragEndRef.current = Date.now();
          pointerStartRef.current = null;
          pointerDraggedRef.current = false;
        }}
        onPointerCancelCapture={() => {
          pointerStartRef.current = null;
          pointerDraggedRef.current = false;
        }}
      >
        <div className="-ml-5 flex touch-pan-y">
          {bedOrder.map((bedOrderItem) => {
            const loadedBed = bedsById.get(bedOrderItem.id);
            const bed = loadedBed
              ? farmSelectionBedNode(loadedBed, visibleGroupIds, groupsById)
              : null;
            return (
              <div
                className="min-w-0 shrink-0 basis-full pl-5 md:basis-1/2 xl:basis-1/3"
                data-bed-id={bedOrderItem.id}
                key={bedOrderItem.id}
              >
                <FarmSelectionBedCard
                  bed={bed}
                  houseNumber={bedOrderItem.houseNumber}
                  bedNumber={bedOrderItem.number}
                  selectedIds={selectedIds}
                  onToggleGroups={onToggleGroups}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function FarmSelectionBedCard({
  bed,
  bedNumber,
  houseNumber,
  selectedIds,
  onToggleGroups,
}: {
  bed: BedNode | null;
  bedNumber: number;
  houseNumber: number;
  selectedIds: Set<number>;
  onToggleGroups: (groups: OrchidGroup[]) => void;
}) {
  const maxCell = Math.max(1, Math.floor(bed?.positionUnitCount ?? 28));
  return (
    <section>
      <div className="flex h-7 items-center gap-2 pl-9 max-lg:h-10">
        <SelectionCheckbox
          label={`${houseNumber}동 ${bedNumber}다이 전체`}
          {...selectionState(bed?.groups ?? [], selectedIds)}
          disabled={!bed || bed.groups.length === 0}
          onChange={() => onToggleGroups(bed?.groups ?? [])}
        />
        <h4 className="text-sm font-semibold text-foreground">
          {houseNumber}동 {bedNumber}다이
        </h4>
        <span className="ml-auto text-meta text-muted-foreground">
          {bed ? `${bed.groups.length}묶음` : "불러오는 중"}
        </span>
      </div>
      {bed ? (
        inPairs(bedDisplayZones(bed)).map((zones, pair) => (
          <div key={pair} className={cn(bedGridClassName, pair > 0 && "mt-1")}>
            <div className="pt-8 max-lg:pt-10">
              <CellScale maxCell={maxCell} />
            </div>
            {zones.map(({ side, zone }, index) =>
              zone ? (
                <BedSideZone
                  key={zone.id}
                  bedNumber={bed.number}
                  houseNumber={houseNumber}
                  maxCell={maxCell}
                  selectedIds={selectedIds}
                  side={side}
                  zone={zone}
                  onToggle={onToggleGroups}
                />
              ) : (
                <div
                  className="group/zone flex min-w-0 flex-col text-meta text-muted-foreground"
                  key={`${side}-${index}`}
                  aria-disabled="true"
                >
                  <p className="flex h-8 items-center px-2 max-lg:h-10">
                    {sideLabel(side)}
                  </p>
                  <div className="flex flex-1 items-center justify-center border-y border-l border-border bg-panel group-last/zone:border-r">
                    비어 있음
                  </div>
                </div>
              ),
            )}
          </div>
        ))
      ) : (
        <div className="mt-8 ml-7 min-h-44 bg-panel" />
      )}
    </section>
  );
}

function BedSideZone({
  bedNumber,
  houseNumber,
  maxCell,
  selectedIds,
  side,
  zone,
  onToggle,
}: {
  bedNumber: number;
  houseNumber: number;
  maxCell: number;
  selectedIds: Set<number>;
  side: BedZoneSide;
  zone: ZoneNode;
  onToggle: (groups: OrchidGroup[]) => void;
}) {
  return (
    <div className="group/zone min-w-0">
      <div className="flex h-8 items-center gap-2 pl-2 text-meta text-foreground max-lg:h-10">
        <SelectionCheckbox
          label={`${houseNumber}동 ${bedNumber}다이 ${sideLabel(side)} 전체`}
          {...selectionState(zone.groups, selectedIds)}
          disabled={zone.groups.length === 0}
          onChange={() => onToggle(zone.groups)}
        />
        <p className="min-w-0 truncate">
          {sideLabel(side)}
          <span className="ml-1.5 text-muted-foreground">
            {zone.groups.length}묶음
          </span>
        </p>
      </div>
      <div className="border-y border-l border-border group-last/zone:border-r">
        {Array.from({ length: maxCell }, (_, index) => maxCell - index).map(
          (cell) => {
            const group = zone.groups.find((candidate) =>
              isGroupInCell(candidate, cell),
            );
            if (!group)
              return (
                <div
                  key={cell}
                  aria-label={`${zone.name} ${cell}칸 빈 칸`}
                  className="h-5 border-b border-border-subtle last:border-b-0 max-lg:h-8"
                />
              );

            const startsGroup = group.endPosition === cell;
            const endsGroup = !isGroupInCell(group, cell - 1);
            // Phones: the quantity goes on the group's second cell, so a long name cannot hide it.
            const secondCell = group.endPosition === cell + 1;
            const quantity = `${group.quantity.toLocaleString("ko-KR")}분`;
            const selected = selectedIds.has(group.id);
            return (
              <button
                key={cell}
                type="button"
                data-group-start={startsGroup ? "" : undefined}
                aria-pressed={selected}
                aria-label={`${zone.name} ${cell}칸 ${group.varietyName} ${group.quantity}분`}
                title={`${group.varietyName} ${quantity}`}
                className={cn(
                  "flex h-5 w-full min-w-0 cursor-pointer items-center gap-1 text-left text-meta leading-4 text-foreground max-lg:h-8",
                  selected
                    ? "border-x-2 border-map-selected bg-map-selected-soft px-1.5"
                    : "border-x px-1.75",
                  startsGroup && (selected ? "border-t-2" : "border-t"),
                  endsGroup && (selected ? "border-b-2" : "border-b"),
                )}
                style={
                  selected
                    ? undefined
                    : {
                        backgroundColor: ORCHID_BLOCK_COLORS.NORMAL.fill,
                        borderColor: ORCHID_BLOCK_COLORS.NORMAL.border,
                      }
                }
                onClick={() => onToggle([group])}
              >
                {startsGroup ? (
                  <>
                    <span
                      className={cn("truncate", selected && "font-semibold")}
                    >
                      {group.varietyName}
                    </span>
                    <span
                      className={cn("shrink-0", !endsGroup && "max-lg:hidden")}
                    >
                      {quantity}
                    </span>
                  </>
                ) : secondCell ? (
                  <span className="lg:hidden">{quantity}</span>
                ) : null}
              </button>
            );
          },
        )}
      </div>
    </div>
  );
}

function isGroupInCell(group: OrchidGroup, cell: number) {
  if (group.startPosition == null || group.endPosition == null) return false;
  return cell >= group.startPosition + 1 && cell <= group.endPosition;
}

export function SelectionCheckbox({
  checked,
  disabled = false,
  indeterminate,
  label,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  indeterminate: boolean;
  label: string;
  onChange: () => void;
}) {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);

  return (
    // The label only widens the touch area on phones.
    <label className="contents max-lg:-m-2.5 max-lg:flex max-lg:size-10 max-lg:shrink-0 max-lg:items-center max-lg:justify-center">
      <input
        ref={ref}
        aria-label={label}
        checked={checked}
        className="h-4 w-4 shrink-0 cursor-pointer accent-map-selected disabled:cursor-not-allowed disabled:opacity-35 max-lg:size-5"
        disabled={disabled}
        type="checkbox"
        onClick={(event) => event.stopPropagation()}
        onChange={onChange}
      />
    </label>
  );
}

function sideLabel(side: BedZoneSide) {
  switch (side) {
    case "LEFT":
      return "좌측";
    case "RIGHT":
      return "우측";
    case "CUSTOM":
      return "사용자 구역";
    case "HANGING":
      return "행잉";
  }
}

function bedDisplayZones(bed: BedNode) {
  const standardSides: BedZoneSide[] = ["LEFT", "RIGHT"];
  return [
    ...standardSides.map((side) => ({
      side,
      zone: bed.zones.find((zone) => zone.side === side) ?? null,
    })),
    ...bed.zones
      .filter((zone) => zone.side === "CUSTOM" || zone.side === "HANGING")
      .map((zone) => ({ side: zone.side, zone })),
  ];
}
