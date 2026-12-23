"use client";

import useEmblaCarousel from "embla-carousel-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { BedZoneSide, OrchidGroup } from "@/entities/farm/types";
import { scrollToMiddle } from "@/shared/lib/scrollToMiddle";
import { Button } from "@/shared/ui/primitives/button";
import { PhoneBedPager } from "./PhoneBedPager";
import {
  BedNode,
  ZoneNode,
  farmSelectionBedNode,
  selectionState,
} from "./farmSelectionTree";

export function FarmSelectionBedCarousel({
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
  bedOrder: Array<{
    id: number;
    houseId: number;
    houseNumber: number;
    number: number;
  }>;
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
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: "start",
    containScroll: "trimSnaps",
    dragFree: false,
    loop: false,
    slidesToScroll: 1,
  });
  const [activeBedIndex, setActiveBedIndex] = useState(0);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const pointerDraggedRef = useRef(false);
  const lastDragEndRef = useRef(0);
  const houses = useMemo(
    () =>
      bedOrder.filter(
        (bed, index) =>
          index === 0 || bed.houseId !== bedOrder[index - 1]?.houseId,
      ),
    [bedOrder],
  );
  const activeHouseIndex = houses.findIndex(
    (house) => house.houseId === bedOrder[activeBedIndex]?.houseId,
  );

  function scrollToHouse(houseIndex: number) {
    const houseId = houses[houseIndex]?.houseId;
    if (houseId == null) return;
    const bedIndex = bedOrder.findIndex((bed) => bed.houseId === houseId);
    if (bedIndex >= 0) emblaApi?.scrollTo(bedIndex);
  }

  useEffect(() => {
    if (!emblaApi) return;
    const handleSelect = () => {
      const index = emblaApi.selectedScrollSnap();
      setActiveBedIndex(index);
      onViewportIndexChange(index);
    };
    emblaApi.on("reInit", handleSelect);
    emblaApi.on("select", handleSelect);
    emblaApi.reInit();
    return () => {
      emblaApi.off("reInit", handleSelect);
      emblaApi.off("select", handleSelect);
    };
  }, [bedOrder, emblaApi, onViewportIndexChange]);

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
    <div ref={carouselRef} className="space-y-2">
      <div className="sticky -top-3 z-10 -mx-3 bg-muted px-3 py-2 lg:hidden">
        <PhoneBedPager
          bedOrder={bedOrder}
          activeIndex={activeBedIndex}
          stops={searchStops}
          onSelectIndex={(index) => emblaApi?.scrollTo(index)}
        />
      </div>
      <div className="flex items-center justify-between gap-2 max-lg:hidden">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-sm font-bold whitespace-nowrap text-foreground-subtle">
            전체 배치
          </p>
          <p className="text-xs text-[#718077] max-sm:hidden">
            다이 전체 또는 구역별로 선택하세요.
          </p>
        </div>
        <div className="flex items-center justify-end gap-2">
          <select
            aria-label="동 이동"
            className="h-8 rounded-md border border-[#d7dfd5] bg-white px-2 text-xs font-semibold text-foreground-subtle max-lg:h-10"
            value={bedOrder[activeBedIndex]?.houseId ?? ""}
            onChange={(event) => {
              const nextHouseId = Number(event.target.value);
              scrollToHouse(
                houses.findIndex((house) => house.houseId === nextHouseId),
              );
            }}
          >
            {houses.map((house) => (
              <option key={house.houseId} value={house.houseId}>
                {house.houseNumber}동
              </option>
            ))}
          </select>
          <Button
            aria-label="이전 동"
            variant="outline"
            size="icon-sm"
            className="max-lg:size-10"
            disabled={activeHouseIndex <= 0}
            type="button"
            onClick={() => scrollToHouse(activeHouseIndex - 1)}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            aria-label="다음 동"
            variant="outline"
            size="icon-sm"
            className="max-lg:size-10"
            disabled={
              activeHouseIndex < 0 || activeHouseIndex >= houses.length - 1
            }
            type="button"
            onClick={() => scrollToHouse(activeHouseIndex + 1)}
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div
        ref={emblaRef}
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
        <div className="-ml-3 flex touch-pan-y">
          {bedOrder.map((bedOrderItem) => {
            const loadedBed = bedsById.get(bedOrderItem.id);
            const bed = loadedBed
              ? farmSelectionBedNode(loadedBed, visibleGroupIds, groupsById)
              : null;
            return (
              <div
                className="min-w-0 shrink-0 basis-full pl-3 md:basis-1/2 lg:basis-1/3"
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
  return (
    <div className="overflow-hidden rounded-md border border-input bg-white">
      <div className="flex items-center gap-2 border-b border-border bg-secondary px-3 py-1.5 max-lg:py-2.5">
        <SelectionCheckbox
          label={`${houseNumber}동 ${bedNumber}다이 전체`}
          {...selectionState(bed?.groups ?? [], selectedIds)}
          disabled={!bed || bed.groups.length === 0}
          onChange={() => onToggleGroups(bed?.groups ?? [])}
        />
        <span className="text-sm font-bold text-[#26352b]">
          {houseNumber}동 {bedNumber}다이
        </span>
        <span className="ml-auto text-xs text-[#718077]">
          {bed ? `${bed.groups.length}묶음` : "불러오는 중"}
        </span>
      </div>
      <div className="grid min-h-44 grid-cols-2 gap-px bg-border">
        {bed ? (
          bedDisplayZones(bed).map(({ side, zone }, index) =>
            zone ? (
              <BedSideZone
                key={zone.id}
                bedNumber={bed.number}
                houseNumber={houseNumber}
                maxCell={Math.max(1, Math.floor(bed.positionUnitCount ?? 28))}
                selectedIds={selectedIds}
                side={side}
                zone={zone}
                onToggle={onToggleGroups}
              />
            ) : (
              <div
                className="flex min-h-44 flex-col items-center justify-center bg-neutral-soft px-2 text-center text-[#9aa39c]"
                key={`${side}-${index}`}
                aria-disabled="true"
              >
                <span className="text-xs font-bold">{sideLabel(side)}</span>
                <span className="mt-1 text-[11px]">비어 있음</span>
              </div>
            ),
          )
        ) : (
          <div className="col-span-2 min-h-44 bg-neutral-soft" />
        )}
      </div>
    </div>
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
    <div className="min-h-44 bg-white p-2 max-lg:p-1.5">
      <div className="flex items-center gap-2 px-1 pb-1 max-lg:py-2">
        <SelectionCheckbox
          label={`${houseNumber}동 ${bedNumber}다이 ${sideLabel(side)} 전체`}
          {...selectionState(zone.groups, selectedIds)}
          onChange={() => onToggle(zone.groups)}
        />
        <div className="min-w-0">
          <p className="text-xs font-bold text-[#435047]">{sideLabel(side)}</p>
        </div>
      </div>
      <div
        className="mt-1 grid grid-cols-[22px_minmax(0,1fr)] overflow-hidden rounded border border-[#e4e8e4] bg-white max-lg:grid-cols-[24px_minmax(0,1fr)]"
        style={{ gridTemplateRows: `repeat(${maxCell}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: maxCell }, (_, index) => maxCell - index).map(
          (cell) => {
            const group = zone.groups.find((candidate) =>
              isGroupInCell(candidate, cell),
            );
            const startsGroup = group?.endPosition === cell;
            // Phones: the quantity goes on the group's second cell, so a long name cannot hide it.
            const secondCell = group != null && group.endPosition === cell + 1;
            const singleCell =
              group != null && !isGroupInCell(group, cell - 1) && startsGroup;
            const quantity = group
              ? `${group.quantity.toLocaleString("ko-KR")}분`
              : "";
            const selected = group != null && selectedIds.has(group.id);
            const lastCell = cell === 1;

            return (
              <div className="contents" key={cell}>
                <div
                  className={`flex min-h-5 items-center justify-end border-r border-[#e4e8e4] pr-1 text-[9px] font-semibold text-[#829087] max-lg:min-h-8 max-lg:text-[11px] ${
                    lastCell ? "" : "border-b border-border-subtle"
                  }`}
                >
                  {cell % 5 === 0 || cell === maxCell ? cell : ""}
                </div>
                {group ? (
                  <button
                    type="button"
                    data-group-start={startsGroup ? "" : undefined}
                    aria-pressed={selected}
                    aria-label={`${zone.name} ${cell}칸 ${group.varietyName} ${group.quantity}분`}
                    className={`flex min-h-5 min-w-0 cursor-pointer items-center px-1 text-left text-[10px] font-semibold transition max-lg:min-h-8 max-lg:text-xs ${startsGroup ? "border-t" : "border-t-0"} ${
                      selected
                        ? "border-[#0c7b38] bg-primary text-white"
                        : "border-input bg-muted text-foreground-subtle hover:bg-secondary"
                    }`}
                    onClick={() => onToggle([group])}
                  >
                    {startsGroup ? (
                      <>
                        <span className="min-w-0 truncate px-1 max-lg:hidden">
                          {group.varietyName} · {quantity}
                        </span>
                        <span className="min-w-0 truncate px-1 lg:hidden">
                          {group.varietyName}
                        </span>
                        {singleCell ? (
                          <span className="ml-auto shrink-0 lg:hidden">
                            {quantity}
                          </span>
                        ) : null}
                      </>
                    ) : secondCell ? (
                      <span className="px-1 lg:hidden">{quantity}</span>
                    ) : null}
                  </button>
                ) : (
                  <div
                    aria-label={`${zone.name} ${cell}칸 빈 칸`}
                    className={`flex min-h-5 items-center bg-white px-1 max-lg:min-h-8 ${
                      lastCell ? "" : "border-b border-border-subtle"
                    }`}
                  />
                )}
              </div>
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
        className="h-4 w-4 shrink-0 accent-primary disabled:cursor-not-allowed disabled:opacity-35 max-lg:size-5"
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
