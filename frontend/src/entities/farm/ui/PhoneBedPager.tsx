import { ChevronLeft, ChevronRight } from "lucide-react";
import type { OrchidManagementBedOrderItem } from "@/entities/farm/types";
import { Button } from "@/shared/ui/primitives/button";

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
    <div className="flex items-center gap-2 lg:hidden">
      <select
        aria-label="동 이동"
        className="h-10 shrink-0 rounded-md border border-input bg-white px-2 font-semibold"
        value={active?.houseId ?? ""}
        onChange={(event) => selectHouse(Number(event.target.value))}
      >
        {houses.map((house) => (
          <option key={house.houseId} value={house.houseId}>
            {house.houseNumber}동
          </option>
        ))}
      </select>
      <div className="flex min-w-0 flex-1 items-center">
        <Button
          aria-label={stops ? "이전 검색 결과" : "이전 다이"}
          variant="outline"
          size="icon-sm"
          className="size-10"
          disabled={previous == null}
          type="button"
          onClick={() => {
            if (previous != null) onSelectIndex(previous);
          }}
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </Button>
        <p
          aria-live="polite"
          className="min-w-0 flex-1 text-center text-sm leading-tight font-bold"
        >
          <span className="whitespace-nowrap">
            {active ? `${active.houseNumber}동 ${active.number}다이` : ""}
          </span>{" "}
          <span className="text-xs font-medium whitespace-nowrap text-muted-foreground">
            {stops ? "검색 " : ""}
            {position >= 0 ? `${position + 1} / ` : ""}
            {counted.length}
            {stops ? "곳" : ""}
          </span>
        </p>
        <Button
          aria-label={stops ? "다음 검색 결과" : "다음 다이"}
          variant="outline"
          size="icon-sm"
          className="size-10"
          disabled={next == null}
          type="button"
          onClick={() => {
            if (next != null) onSelectIndex(next);
          }}
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
