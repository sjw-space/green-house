"use client";

import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import type {
  OrchidManagementBedOrderItem,
  VisibleBedCount,
} from "@/entities/farm/types";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/primitives/button";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";

export default function BedNavigationToolbar({
  houses,
  startHouseId,
  visibleBedCount,
  hasPreviousHouse,
  hasNextHouse,
  distinguishVarietyColors,
  actualPlacement,
  createActive,
  showScale,
  onPrevious,
  onNext,
  onGoToHouse,
  onVisibleBedCountChange,
  onToggleVarietyColors,
  onToggleActualPlacement,
  onOpenCreate,
  onToggleScale,
}: {
  houses: OrchidManagementBedOrderItem[];
  startHouseId: number | null;
  visibleBedCount: VisibleBedCount;
  hasPreviousHouse: boolean;
  hasNextHouse: boolean;
  distinguishVarietyColors: boolean;
  actualPlacement: boolean;
  createActive: boolean;
  showScale: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onGoToHouse: (houseId: number) => void;
  onVisibleBedCountChange: (count: VisibleBedCount) => void;
  onToggleVarietyColors: () => void;
  onToggleActualPlacement: () => void;
  onOpenCreate: () => void;
  onToggleScale: () => void;
}) {
  return (
    <section
      aria-label="배치도 도구"
      className="flex min-h-12 shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-border px-4 py-1.75"
    >
      <div className="flex h-8 divide-x divide-input overflow-hidden rounded-sm border border-input bg-white">
        <StepButton
          label="이전 동"
          disabled={!hasPreviousHouse}
          onClick={onPrevious}
        >
          <ChevronLeft aria-hidden="true" className="size-4" />
        </StepButton>
        <span className="relative flex">
          <select
            aria-label="동 이동"
            className="h-full min-w-17 cursor-pointer appearance-none bg-transparent pr-7 pl-3 text-sm font-semibold text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
            value={startHouseId ?? ""}
            onChange={(event) => onGoToHouse(Number(event.target.value))}
          >
            {uniqueHouses(houses).map((house) => (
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
        <StepButton label="다음 동" disabled={!hasNextHouse} onClick={onNext}>
          <ChevronRight aria-hidden="true" className="size-4" />
        </StepButton>
      </div>
      <SegmentedControl
        label="화면에 표시할 다이 수"
        value={String(visibleBedCount) as `${VisibleBedCount}`}
        options={[
          { value: "2", label: "2개" },
          { value: "3", label: "3개" },
          { value: "4", label: "4개" },
        ]}
        onChange={(value) =>
          onVisibleBedCountChange(Number(value) as VisibleBedCount)
        }
      />
      <div className="ml-auto flex flex-wrap items-center gap-x-3 gap-y-2">
        <div
          role="group"
          aria-label="배치도 보기"
          className="flex h-8 divide-x divide-input overflow-hidden rounded-sm border border-input bg-white"
        >
          <ViewToggle
            pressed={distinguishVarietyColors}
            onClick={onToggleVarietyColors}
          >
            색상 구별
          </ViewToggle>
          <ViewToggle
            pressed={actualPlacement}
            onClick={onToggleActualPlacement}
          >
            실제 배치
          </ViewToggle>
          <ViewToggle pressed={showScale} onClick={onToggleScale}>
            눈금
          </ViewToggle>
        </div>
        <Button
          aria-pressed={createActive}
          size="sm"
          className={cn(
            createActive &&
              "border border-input bg-accent font-semibold text-foreground-subtle hover:bg-accent",
          )}
          onClick={onOpenCreate}
        >
          난 묶음 추가
        </Button>
      </div>
    </section>
  );
}

function StepButton({
  children,
  disabled,
  label,
  onClick,
}: {
  children: ReactNode;
  disabled: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      className="flex w-8 items-center justify-center text-foreground-subtle outline-none hover:bg-panel focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary disabled:bg-panel disabled:text-border-strong"
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function ViewToggle({
  children,
  pressed,
  onClick,
}: {
  children: ReactNode;
  pressed: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cn(
        "px-3 text-sm whitespace-nowrap text-foreground-subtle outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
        pressed ? "bg-accent font-semibold" : "hover:bg-panel",
      )}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function uniqueHouses(houses: OrchidManagementBedOrderItem[]) {
  return houses.filter(
    (house, index) =>
      index === 0 || houses[index - 1]?.houseId !== house.houseId,
  );
}
