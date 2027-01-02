"use client";

import useEmblaCarousel from "embla-carousel-react";
import { useEffect, useMemo, useRef } from "react";
import type {
  OrchidManagementBedOrderItem,
  PhysicalBed,
  VisibleBedCount,
} from "@/entities/farm/types";
import type { MapCellRangePick, OrchidSelection } from "../../model/types";
import { resolveActualPlacementMaxPosition } from "../../lib/bedLayoutUtils";
import type { MapClick } from "../../lib/selectionPath";
import PhysicalBedBlock from "./PhysicalBedBlock";

// A finger moves a little during a tap; for touch use the carousel's own drag threshold.
const MOUSE_DRAG_PX = 6;
const TOUCH_DRAG_PX = 10;

export default function ContinuousBedMap({
  bedOrder,
  bedsById,
  startBedIndex,
  visibleBedCount,
  distinguishVarietyColors,
  actualPlacement,
  filteredOrchidGroupIds,
  multiSelectEnabled,
  selectedOrchidGroupIds,
  selection,
  showScale,
  cellRangePick,
  slideCount,
  onStartBedIndexChange,
  onPickCellRange,
  onClickEmptyCell,
  onSelectBedZone,
  onSelectPhysicalBed,
  onSelectOrchidGroup,
}: {
  bedOrder: OrchidManagementBedOrderItem[];
  bedsById: Map<number, PhysicalBed>;
  startBedIndex: number;
  visibleBedCount: VisibleBedCount;
  distinguishVarietyColors: boolean;
  actualPlacement: boolean;
  filteredOrchidGroupIds: Set<number>;
  multiSelectEnabled: boolean;
  selectedOrchidGroupIds: Set<number>;
  selection: OrchidSelection | null;
  showScale: boolean;
  cellRangePick: MapCellRangePick;
  /** Beds shown at once; defaults to `visibleBedCount` (the phone shows one). */
  slideCount?: number;
  onStartBedIndexChange: (index: number) => void;
  onPickCellRange: (bedZoneId: number, cell: number) => void;
  /** A click on an empty cell, selects the zone by default. */
  onClickEmptyCell?: (bedZoneId: number, click: MapClick) => void;
  onSelectBedZone: (bedZoneId: number) => void;
  onSelectPhysicalBed: (physicalBedId: number) => void;
  onSelectOrchidGroup: (orchidGroupId: number, click: MapClick) => void;
}) {
  const perView = slideCount ?? visibleBedCount;
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const pointerDraggedRef = useRef(false);
  const lastDragEndRef = useRef(0);
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: "start",
    loop: false,
    dragFree: false,
    slidesToScroll: 1,
    containScroll: "trimSnaps",
    startIndex: startBedIndex,
  });

  useEffect(() => {
    if (!emblaApi) return;
    const syncSelection = () =>
      onStartBedIndexChange(emblaApi.selectedScrollSnap());
    emblaApi.on("select", syncSelection);
    return () => {
      emblaApi.off("select", syncSelection);
    };
  }, [emblaApi, onStartBedIndexChange]);

  useEffect(() => {
    if (!emblaApi) return;
    emblaApi.reInit();
    emblaApi.scrollTo(startBedIndex, true);
  }, [emblaApi, startBedIndex, perView]);

  const renderStartIndex = Math.max(0, startBedIndex - perView);
  const renderEndIndex = Math.min(bedOrder.length, startBedIndex + perView * 2);
  const actualPlacementMaxPosition = useMemo(() => {
    if (!actualPlacement) return null;
    const visibleBedOrder = bedOrder.slice(
      startBedIndex,
      startBedIndex + perView,
    );
    return resolveActualPlacementMaxPosition(
      visibleBedOrder.map((item) => bedsById.get(item.id)?.positionUnitCount),
    );
  }, [actualPlacement, bedOrder, bedsById, startBedIndex, perView]);

  return (
    <section
      className="h-full min-h-0 touch-manipulation overflow-hidden bg-white lg:px-4 lg:pt-2 lg:pb-2.5"
      data-testid="map-root"
    >
      <div
        ref={emblaRef}
        className="h-full overflow-hidden"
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
            Math.hypot(event.clientX - start.x, event.clientY - start.y) >
              (event.pointerType === "mouse" ? MOUSE_DRAG_PX : TOUCH_DRAG_PX)
          ) {
            pointerDraggedRef.current = true;
          }
        }}
        onPointerUpCapture={() => {
          if (pointerDraggedRef.current) {
            lastDragEndRef.current = Date.now();
          }
          pointerStartRef.current = null;
          pointerDraggedRef.current = false;
        }}
        onPointerCancelCapture={() => {
          pointerStartRef.current = null;
          pointerDraggedRef.current = false;
        }}
      >
        <div className="-ml-5 flex h-full touch-pan-y max-lg:-ml-3">
          {bedOrder.map((bedOrderItem, index) => {
            const bed = bedsById.get(bedOrderItem.id);
            return (
              <div
                key={bedOrderItem.id}
                className="min-w-0 shrink-0 pl-5 max-lg:pl-3"
                style={{ flexBasis: `${100 / perView}%` }}
              >
                {bed && index >= renderStartIndex && index < renderEndIndex ? (
                  <PhysicalBedBlock
                    bed={bed}
                    layoutMaxPosition={actualPlacementMaxPosition}
                    distinguishVarietyColors={distinguishVarietyColors}
                    filteredOrchidGroupIds={filteredOrchidGroupIds}
                    multiSelectEnabled={multiSelectEnabled}
                    selectedOrchidGroupIds={selectedOrchidGroupIds}
                    selection={selection}
                    showScale={showScale}
                    cellRangePick={cellRangePick}
                    onPickCellRange={onPickCellRange}
                    onClickEmptyCell={onClickEmptyCell ?? onSelectBedZone}
                    onSelectBedZone={onSelectBedZone}
                    onSelectPhysicalBed={onSelectPhysicalBed}
                    onSelectOrchidGroup={onSelectOrchidGroup}
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    className="flex h-full items-center justify-center bg-panel text-sm text-muted-foreground"
                  >
                    {index >= renderStartIndex && index < renderEndIndex
                      ? `${bedOrderItem.houseNumber}동 ${bedOrderItem.number}다이 불러오는 중`
                      : null}
                  </div>
                )}
              </div>
            );
          })}
          {Array.from({ length: Math.max(0, perView - 1) }, (_, index) => (
            <div
              aria-hidden="true"
              className="min-w-0 shrink-0 pl-5 max-lg:pl-3"
              key={`end-placeholder-${index}`}
              style={{ flexBasis: `${100 / perView}%` }}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
