import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import type { OrchidManagementBedOrderItem } from "@/entities/farm/types";
import { cn } from "@/shared/lib/cn";

type BedOrder = Pick<
  OrchidManagementBedOrderItem,
  "id" | "houseId" | "houseNumber" | "number"
>[];

/**
 * Phones show one bed at a time: jump to a house, or step bed by bed. While searching the steps
 * and the count cover only the beds with results (`stops`).
 */
export function PhoneBedPager({
  bedOrder,
  activeIndex,
  stops = null,
  onSelectIndex,
}: {
  bedOrder: BedOrder;
  activeIndex: number;
  stops?: number[] | null;
  onSelectIndex: (index: number) => void;
}) {
  const active = bedOrder[activeIndex];
  const indexes = stops ?? bedOrder.map((_, index) => index);
  const previous = indexes.findLast((index) => index < activeIndex);
  const next = indexes.find((index) => index > activeIndex);
  const counted =
    stops ??
    indexes.filter((index) => bedOrder[index].houseId === active?.houseId);
  const position = counted.indexOf(activeIndex);
  const houses = bedOrder.filter(
    (bed, index) => bed.houseId !== bedOrder[index - 1]?.houseId,
  );

  function selectHouse(houseId: number) {
    const inHouse = (index: number) => bedOrder[index].houseId === houseId;
    const index =
      indexes.find(inHouse) ??
      bedOrder.findIndex((bed) => bed.houseId === houseId);
    if (index >= 0) onSelectIndex(index);
  }

  return (
    <div className="flex h-11 rounded-sm border border-input bg-white *:border-input *:not-first:border-l lg:hidden">
      <div className="relative shrink-0">
        <select
          aria-label="동 이동"
          className="h-full appearance-none rounded-l-[3px] bg-transparent pr-8 pl-3 outline-none focus-visible:shadow-[inset_0_0_0_1.5px_var(--color-primary)]"
          value={active?.houseId ?? ""}
          onChange={(event) => selectHouse(Number(event.target.value))}
        >
          {houses.map((house) => (
            <option key={house.houseId} value={house.houseId}>
              {house.houseNumber}동
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2"
        />
      </div>
      <button
        aria-label={stops ? "이전 검색 결과" : "이전 다이"}
        className={stepClassName}
        disabled={previous == null}
        type="button"
        onClick={() => {
          if (previous != null) onSelectIndex(previous);
        }}
      >
        <ChevronLeft className="size-5" aria-hidden="true" />
      </button>
      <p
        aria-live="polite"
        className="min-w-0 flex-1 self-stretch text-center text-sm leading-[2.625rem] font-semibold whitespace-nowrap"
      >
        {active ? `${active.houseNumber}동 ${active.number}다이` : ""}{" "}
        <span className="text-meta font-normal text-muted-foreground">
          {stops ? "검색 " : ""}
          {position >= 0 ? `${position + 1} / ` : ""}
          {counted.length}
          {stops ? "곳" : ""}
        </span>
      </p>
      <button
        aria-label={stops ? "다음 검색 결과" : "다음 다이"}
        className={cn(stepClassName, "rounded-r-[3px]")}
        disabled={next == null}
        type="button"
        onClick={() => {
          if (next != null) onSelectIndex(next);
        }}
      >
        <ChevronRight className="size-5" aria-hidden="true" />
      </button>
    </div>
  );
}

const stepClassName =
  "flex w-11 shrink-0 items-center justify-center text-foreground outline-none focus-visible:shadow-[inset_0_0_0_1.5px_var(--color-primary)] disabled:text-foreground-subtle disabled:opacity-50";
