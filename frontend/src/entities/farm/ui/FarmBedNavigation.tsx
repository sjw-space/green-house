"use client";

import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import type { FarmBedCarousel, FarmBedOrder } from "./useFarmBedCarousel";

type NavigationProps = {
  bedOrder: FarmBedOrder;
  carousel: FarmBedCarousel;
  /** There are no beds to go to now. The buttons keep their place. */
  disabled?: boolean;
};

/** Wide screens: from house to house. With `picker` the house can be chosen from a list too. */
export function HouseStepper({
  bedOrder,
  carousel,
  disabled = false,
  picker = false,
}: NavigationProps & { picker?: boolean }) {
  const houses = bedOrder.filter(
    (bed, index) => bed.houseId !== bedOrder[index - 1]?.houseId,
  );
  const activeHouseId = bedOrder[carousel.activeIndex]?.houseId;
  const activeHouse = houses.findIndex(
    (house) => house.houseId === activeHouseId,
  );

  function showHouse(houseId: number | undefined) {
    const index = bedOrder.findIndex((bed) => bed.houseId === houseId);
    if (index >= 0) carousel.api?.scrollTo(index);
  }

  return (
    <Stepper
      unit="동"
      previousDisabled={disabled || activeHouse <= 0}
      nextDisabled={
        disabled || activeHouse < 0 || activeHouse >= houses.length - 1
      }
      onPrevious={() => showHouse(houses[activeHouse - 1]?.houseId)}
      onNext={() => showHouse(houses[activeHouse + 1]?.houseId)}
    >
      {picker ? (
        <span className="relative flex">
          <select
            aria-label="동 이동"
            className="h-full min-w-17 cursor-pointer appearance-none bg-transparent pr-7 pl-3 text-sm text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
            value={activeHouseId ?? ""}
            onChange={(event) => showHouse(Number(event.target.value))}
          >
            {houses.map((house) => (
              <option key={house.houseId} value={house.houseId}>
                {house.houseNumber}동
              </option>
            ))}
          </select>
          <ChevronDown
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 right-2 size-4 -translate-y-1/2 text-foreground-subtle"
          />
        </span>
      ) : null}
    </Stepper>
  );
}

/**
 * Wide screens: on to the beds of the house that do not fit, as many at a time as are shown.
 * Nothing when all of them are in sight.
 */
export function BedStepper({
  bedOrder,
  carousel,
  disabled = false,
}: NavigationProps) {
  const { activeIndex, visibleCount } = carousel;
  const houseId = bedOrder[activeIndex]?.houseId;
  const first = bedOrder.findIndex((bed) => bed.houseId === houseId);
  const last = bedOrder.findLastIndex((bed) => bed.houseId === houseId);
  const lastShown = Math.min(last, activeIndex + visibleCount - 1);
  const from = bedOrder[activeIndex]?.number;
  const to = bedOrder[lastShown]?.number;
  const count = last - first + 1;

  if (from == null || !visibleCount || count <= visibleCount) return null;

  return (
    <Stepper
      unit="다이"
      previousDisabled={disabled || activeIndex <= first}
      nextDisabled={disabled || lastShown >= last}
      onPrevious={() =>
        carousel.api?.scrollTo(Math.max(first, activeIndex - visibleCount))
      }
      onNext={() => carousel.api?.scrollTo(activeIndex + visibleCount)}
    >
      <span
        aria-live="polite"
        className="flex min-w-24 items-center justify-center px-2 text-sm whitespace-nowrap text-foreground tabular-nums"
      >
        {count}개 중 {from === to ? from : `${from}–${to}`}다이
      </span>
    </Stepper>
  );
}

function Stepper({
  unit,
  previousDisabled,
  nextDisabled,
  onPrevious,
  onNext,
  children,
}: {
  unit: string;
  previousDisabled: boolean;
  nextDisabled: boolean;
  onPrevious: () => void;
  onNext: () => void;
  children?: ReactNode;
}) {
  const buttonClassName =
    "flex w-8 items-center justify-center text-foreground-subtle hover:bg-panel focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary disabled:bg-panel disabled:text-border-strong";
  return (
    <div className="flex h-8 shrink-0 overflow-hidden rounded-sm border border-input bg-white *:border-input *:not-first:border-l max-lg:hidden">
      <button
        type="button"
        aria-label={`이전 ${unit}`}
        className={buttonClassName}
        disabled={previousDisabled}
        onClick={onPrevious}
      >
        <ChevronLeft className="size-4" aria-hidden="true" />
      </button>
      {children}
      <button
        type="button"
        aria-label={`다음 ${unit}`}
        className={buttonClassName}
        disabled={nextDisabled}
        onClick={onNext}
      >
        <ChevronRight className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}

/** The cell numbers of a bed, once at its left: its zones have the same cells. */
export function CellScale({ maxCell }: { maxCell: number }) {
  return (
    <div
      aria-hidden="true"
      className="border-t border-transparent text-meta text-muted-foreground tabular-nums"
    >
      {Array.from({ length: maxCell }, (_, index) => maxCell - index).map(
        (cell) => (
          <div
            key={cell}
            className="flex h-5 items-center justify-end pr-1.5 max-lg:h-8"
          >
            {cell % 5 === 0 || cell === maxCell ? cell : ""}
          </div>
        ),
      )}
    </div>
  );
}

/** A bed has two zones side by side. More than two go below, each pair with a scale of its own. */
export function inPairs<T>(zones: T[]) {
  return Array.from({ length: Math.ceil(zones.length / 2) }, (_, index) =>
    zones.slice(index * 2, index * 2 + 2),
  );
}

/** The scale and one or two zones beside it. */
export const bedGridClassName =
  "grid grid-cols-[1.75rem_repeat(2,minmax(0,1fr))]";
