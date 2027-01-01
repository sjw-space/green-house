"use client";

import type { BedZone, House, PhysicalBed } from "@/entities/farm/types";
import {
  describePlacement,
  formatCells,
  type FarmPlacementReference,
  type FarmPlacementSelection,
} from "@/entities/farm/model/placement";
import {
  clampCell,
  withEndCell,
  withStartCell,
  type CellRange,
} from "@/entities/farm/model/cellRange";
import { useFarmBedViewportCache } from "@/entities/farm/model/useFarmBedViewportCache";
import { ChevronRight, MapPin } from "lucide-react";
import { useMemo, useState } from "react";
import { cn } from "@/shared/lib/cn";
import { useMobileLayout } from "@/shared/lib/useMobileLayout";
import { useInCard } from "@/shared/ui/CardFields";
import {
  DialogTitleBar,
  phoneScreenBarClassName,
} from "@/shared/ui/DialogFrame";
import { FormField } from "@/shared/ui/FormField";
import { Button, buttonVariants } from "@/shared/ui/primitives/button";
import {
  Dialog,
  DialogActions,
  DialogContent,
  useMarkEntered,
} from "@/shared/ui/primitives/dialog";
import { BedStepper, HouseStepper } from "./FarmBedNavigation";
import {
  FarmPlacementBedCarousel,
  PlacementLegend,
  buildCellSet,
} from "./FarmPlacementBedCarousel";
import { PhoneBedPager } from "./PhoneBedPager";
import { useFarmBedCarousel } from "./useFarmBedCarousel";

type ResolvedZone = {
  house: House;
  bed: PhysicalBed;
  zone: BedZone;
};

export function FarmPlacementField({
  className,
  buttonPlaceholder = "칸 선택",
  dialogDescription = "구역을 고른 뒤 차지할 시작 칸과 끝 칸을 지정하세요.",
  dialogTitle = "배치 칸 선택",
  excludeOrchidGroupId = null,
  excludeOrchidGroupIds = [],
  fieldLabel = "배치 칸",
  hiddenOrchidGroupIds = [],
  hint,
  houses,
  referencePlacements = [],
  submitLabel = "선택 완료",
  value,
  onChange,
}: {
  className?: string;
  buttonPlaceholder?: string;
  dialogDescription?: string;
  dialogTitle?: string;
  excludeOrchidGroupId?: number | null;
  excludeOrchidGroupIds?: number[];
  fieldLabel?: string;
  hiddenOrchidGroupIds?: number[];
  hint?: string;
  houses: House[];
  referencePlacements?: FarmPlacementReference[];
  submitLabel?: string;
  value: FarmPlacementSelection | null;
  onChange: (value: FarmPlacementSelection) => void;
}) {
  const markEntered = useMarkEntered();
  const inCard = useInCard();
  const [open, setOpen] = useState(false);

  return (
    <>
      <FormField className={className} label={fieldLabel} hint={hint}>
        {inCard ? (
          // One button over the whole line. What looks like a button in it is only its look.
          <button
            data-control
            className="group/pick flex w-full cursor-pointer items-center gap-2 text-left outline-none"
            type="button"
            onClick={() => setOpen(true)}
          >
            <span
              className={cn("min-w-0 flex-1 truncate", !value && "text-label")}
            >
              {value?.label ?? (
                <>
                  <span className="max-lg:hidden">아직 없음</span>
                  <span className="lg:hidden">{buttonPlaceholder}</span>
                </>
              )}
            </span>
            <span
              aria-hidden="true"
              className={cn(
                buttonVariants({ variant: "outline" }),
                "-mr-2.25 group-hover/pick:bg-panel max-lg:hidden",
              )}
            >
              {value ? "칸 바꾸기" : "칸 선택"}
            </span>
            <ChevronRight
              aria-hidden="true"
              className="size-4.5 shrink-0 text-foreground-subtle lg:hidden"
            />
          </button>
        ) : (
          <button
            data-control
            className="flex h-10 w-full items-center justify-between gap-2 rounded-sm border border-input bg-white px-3 text-left text-sm text-foreground transition outline-none hover:border-primary focus:border-primary focus:ring-1 focus:ring-primary"
            type="button"
            onClick={() => setOpen(true)}
          >
            <span className={value ? "" : "text-muted-foreground"}>
              {value?.label ?? buttonPlaceholder}
            </span>
            <MapPin className="h-4 w-4 shrink-0 text-primary" />
          </button>
        )}
      </FormField>

      {open ? (
        <FarmPlacementPickerDialog
          dialogDescription={dialogDescription}
          dialogTitle={dialogTitle}
          excludeOrchidGroupId={excludeOrchidGroupId}
          excludeOrchidGroupIds={excludeOrchidGroupIds}
          hiddenOrchidGroupIds={hiddenOrchidGroupIds}
          houses={houses}
          initialValue={value}
          referencePlacements={referencePlacements}
          submitLabel={submitLabel}
          onClose={() => setOpen(false)}
          onSelect={(nextValue) => {
            markEntered();
            onChange(nextValue);
            setOpen(false);
          }}
        />
      ) : null}
    </>
  );
}

export function FarmPlacementPickerDialog({
  dialogDescription = "구역을 고른 뒤 차지할 시작 칸과 끝 칸을 지정하세요.",
  dialogTitle = "배치 칸 선택",
  excludeOrchidGroupId = null,
  excludeOrchidGroupIds = [],
  hiddenOrchidGroupIds = [],
  houses,
  initialValue,
  referencePlacements = [],
  submitDisabled = false,
  submitLabel = "선택 완료",
  onClose,
  onSelect,
}: {
  dialogDescription?: string;
  dialogTitle?: string;
  excludeOrchidGroupId?: number | null;
  excludeOrchidGroupIds?: number[];
  hiddenOrchidGroupIds?: number[];
  houses: House[];
  initialValue: FarmPlacementSelection | null;
  referencePlacements?: FarmPlacementReference[];
  submitDisabled?: boolean;
  submitLabel?: string;
  onClose: () => void;
  onSelect: (value: FarmPlacementSelection) => void;
}) {
  const zones = useMemo(() => flattenResolvedZones(houses), [houses]);
  const fallbackZoneId = zones[0]?.zone.id ?? 0;
  const mobile = useMobileLayout() === true;
  // Phones show one bed: start at the bed of the orchid group being placed.
  const sourceZoneId = mobile
    ? findSourceZoneId(
        zones,
        excludeOrchidGroupId == null
          ? excludeOrchidGroupIds
          : [excludeOrchidGroupId, ...excludeOrchidGroupIds],
        referencePlacements,
      )
    : null;
  const [initialBedZoneId] = useState(
    initialValue?.bedZoneId ?? sourceZoneId ?? fallbackZoneId,
  );
  const [bedZoneId, setBedZoneId] = useState(initialBedZoneId);
  // Phones pick nothing in advance, so no overlap warning shows before the first tap.
  const [picked, setPicked] = useState(initialValue != null);
  const chosen = picked || !mobile;
  const selected = zones.find((item) => item.zone.id === bedZoneId) ?? zones[0];
  const maxCell = Math.max(
    1,
    Math.floor(selected?.bed.positionUnitCount ?? 28),
  );
  const [startCell, setStartCell] = useState(initialValue?.startCell ?? 1);
  const [endCell, setEndCell] = useState(initialValue?.endCell ?? 1);

  const normalizedStart = clampCell(Math.min(startCell, endCell), maxCell);
  const normalizedEnd = clampCell(Math.max(startCell, endCell), maxCell);
  const range = { startCell: normalizedStart, endCell: normalizedEnd };
  const selectedCells = chosen
    ? buildCellSet(normalizedStart, normalizedEnd)
    : new Set<number>();
  const referenceOrchidGroupIds = useMemo(
    () =>
      new Set([
        ...excludeOrchidGroupIds,
        ...(excludeOrchidGroupId == null ? [] : [excludeOrchidGroupId]),
      ]),
    [excludeOrchidGroupId, excludeOrchidGroupIds],
  );
  const occupancyExcludedOrchidGroupIds = useMemo(
    () => new Set([...referenceOrchidGroupIds, ...hiddenOrchidGroupIds]),
    [hiddenOrchidGroupIds, referenceOrchidGroupIds],
  );
  const notice = useMemo(
    () =>
      selected && chosen
        ? describePlacement({
            freeOrchidGroupIds: occupancyExcludedOrchidGroupIds,
            orchidGroups: selected.zone.orchidGroups,
            range: { startCell: normalizedStart, endCell: normalizedEnd },
            references: referencePlacements.filter(
              (reference) => reference.bedZoneId === selected.zone.id,
            ),
          })
        : null,
    [
      chosen,
      normalizedEnd,
      normalizedStart,
      occupancyExcludedOrchidGroupIds,
      referencePlacements,
      selected,
    ],
  );
  const hasOverlap = notice?.blocked === true;
  const hint = hasOverlap
    ? null
    : !chosen
      ? "시작 칸과 끝 칸을 차례로 누르세요."
      : picked && initialValue == null && startCell === endCell
        ? "끝 칸을 누르세요."
        : null;
  const selectedLabel =
    selected && chosen
      ? formatSelectionLabel(selected, normalizedStart, normalizedEnd)
      : "";
  const { bedOrder, bedsById, loadAround } = useFarmBedViewportCache(
    selected?.bed.id ?? houses[0]?.physicalBeds[0]?.id ?? null,
  );

  const carousel = useFarmBedCarousel(bedOrder, loadAround);

  function updateRange(next: CellRange) {
    setPicked(true);
    setStartCell(next.startCell);
    setEndCell(next.endCell);
  }

  function updateSpan(nextSpan: number) {
    const span = clampCell(nextSpan, maxCell);
    setPicked(true);
    setEndCell(clampCell(normalizedStart + span - 1, maxCell));
  }

  function selectCell(zoneId: number, cell: number) {
    setPicked(true);
    if (zoneId !== bedZoneId || !chosen) {
      setBedZoneId(zoneId);
      setStartCell(cell);
      setEndCell(cell);
      return;
    }
    if (startCell !== endCell) {
      setStartCell(cell);
      setEndCell(cell);
      return;
    }
    if (cell === startCell) {
      return;
    }
    setStartCell(Math.min(startCell, cell));
    setEndCell(Math.max(startCell, cell));
  }

  return (
    <Dialog
      open={true}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogContent
        className="flex max-h-[calc(100dvh-1rem)] max-w-7xl flex-col overflow-hidden rounded-sm border border-input bg-white"
        phoneScreen={{ title: dialogTitle, className: phoneScreenBarClassName }}
        showCloseButton={false}
      >
        {/* Phones have the title in the top line, and give the space of the sentence to the bed. */}
        <div className="shrink-0 max-lg:hidden">
          <DialogTitleBar title={dialogTitle} context={dialogDescription} />
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-border px-4 py-2 max-lg:flex-col max-lg:flex-nowrap max-lg:items-stretch max-lg:px-3">
          <div className="flex gap-2 max-lg:hidden">
            <HouseStepper bedOrder={bedOrder} carousel={carousel} picker />
            <BedStepper bedOrder={bedOrder} carousel={carousel} />
          </div>
          <PhoneBedPager
            bedOrder={bedOrder}
            activeIndex={carousel.activeIndex}
            onSelectIndex={(index) => carousel.api?.scrollTo(index)}
          />
          <div className="flex h-8 rounded-sm border border-input *:border-input *:not-first:border-l max-lg:h-11 lg:order-last">
            <NumberField
              label="시작 칸"
              max={maxCell}
              min={1}
              value={chosen ? normalizedStart : null}
              onChange={(cell) =>
                updateRange(withStartCell(range, cell, maxCell))
              }
            />
            <NumberField
              label="끝 칸"
              max={maxCell}
              min={1}
              value={chosen ? normalizedEnd : null}
              onChange={(cell) =>
                updateRange(withEndCell(range, cell, maxCell))
              }
            />
            <NumberField
              label="칸수"
              max={maxCell}
              min={1}
              value={chosen ? normalizedEnd - normalizedStart + 1 : null}
              onChange={updateSpan}
            />
          </div>
          <PlacementLegend
            className="lg:grow"
            hasSource={referenceOrchidGroupIds.size > 0}
            referencePlacements={referencePlacements}
          />
        </div>

        <div className="table-scroll min-h-0 flex-1 overflow-y-auto px-4 py-1.5 max-lg:overscroll-contain max-lg:px-3 max-lg:pb-3">
          {houses.length > 0 ? (
            <FarmPlacementBedCarousel
              carousel={carousel}
              overlapping={hasOverlap}
              excludeOrchidGroupId={excludeOrchidGroupId}
              excludeOrchidGroupIds={excludeOrchidGroupIds}
              hiddenOrchidGroupIds={hiddenOrchidGroupIds}
              bedOrder={bedOrder}
              bedsById={bedsById}
              referencePlacements={referencePlacements}
              initialBedZoneId={
                mobile || initialValue ? initialBedZoneId : null
              }
              selectedBedZoneId={chosen ? (selected?.zone.id ?? null) : null}
              selectedCells={selectedCells}
              onViewportIndexChange={loadAround}
              onSelectCell={selectCell}
            />
          ) : (
            <p className="py-8 text-center text-sm text-label">
              선택 가능한 배치 구역이 없습니다.
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5 border-t border-border px-4 py-2 max-lg:flex-col max-lg:items-stretch max-lg:gap-0 max-lg:p-0">
          <p
            aria-live="polite"
            className="mr-auto min-w-0 text-sm max-lg:px-3 max-lg:pt-2"
          >
            {selectedLabel ? (
              <span className="mr-2.5 font-semibold text-foreground tabular-nums max-lg:block">
                {selectedLabel}
              </span>
            ) : null}
            {hint ? (
              <span className="text-meta text-label">{hint}</span>
            ) : notice ? (
              <span className="text-meta text-label">
                <span className={cn(hasOverlap && "text-destructive")}>
                  {notice.place}
                </span>{" "}
                {notice.action}
              </span>
            ) : null}
          </p>
          <DialogActions
            flush
            className="flex items-center gap-1.5 max-lg:border-t-0! max-lg:px-3! max-lg:pt-2! lg:[&>button:last-child]:ml-1.5"
          >
            <Button
              variant="outline"
              className="max-lg:hidden"
              type="button"
              onClick={onClose}
            >
              취소
            </Button>
            <Button
              disabled={!selected || !chosen || hasOverlap || submitDisabled}
              type="button"
              onClick={() => {
                if (!selected || hasOverlap || submitDisabled) return;
                onSelect({
                  bedZoneId: selected.zone.id,
                  startCell: normalizedStart,
                  endCell: normalizedEnd,
                  startPosition: normalizedStart - 1,
                  endPosition: normalizedEnd,
                  label: selectedLabel,
                });
              }}
            >
              {submitLabel}
            </Button>
          </DialogActions>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Holds the typed text until the field is left, so clearing it to type another number works. */
function NumberField({
  label,
  max,
  min,
  value,
  onChange,
}: {
  label: string;
  max: number;
  min: number;
  /** Null: nothing picked yet. */
  value: number | null;
  onChange: (value: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <label className="flex min-w-0 flex-1 items-center gap-1.5 px-2.5 first:rounded-l-[3px] last:rounded-r-[3px] focus-within:shadow-[inset_0_0_0_1.5px_var(--color-primary)] lg:flex-none">
      <span className="text-meta whitespace-nowrap text-label">{label}</span>
      <input
        className="h-full w-11 min-w-0 [appearance:textfield] bg-transparent text-right text-sm text-foreground tabular-nums outline-none max-lg:flex-1 max-lg:text-base lg:shrink-0 [&::-webkit-inner-spin-button]:appearance-none"
        max={max}
        min={min}
        type="number"
        value={draft ?? value ?? ""}
        onBlur={() => {
          if (draft?.trim()) onChange(Number(draft));
          setDraft(null);
        }}
        onChange={(event) => {
          // Only typing has an inputType; the arrow keys apply at once.
          if ((event.nativeEvent as InputEvent).inputType) {
            setDraft(event.target.value);
          } else {
            setDraft(null);
            onChange(Number(event.target.value));
          }
        }}
      />
    </label>
  );
}

/** The zone of the orchid group being placed, when the caller names it. */
function findSourceZoneId(
  zones: ResolvedZone[],
  orchidGroupIds: number[],
  references: FarmPlacementReference[],
) {
  return (
    zones.find(({ zone }) =>
      zone.orchidGroups.some((group) => orchidGroupIds.includes(group.id)),
    )?.zone.id ??
    references.find((reference) => reference.kind === "SOURCE")?.bedZoneId ??
    null
  );
}

function flattenResolvedZones(houses: House[]): ResolvedZone[] {
  return houses.flatMap((house) =>
    house.physicalBeds.flatMap((bed) =>
      bed.bedZones.map((zone) => ({
        house,
        bed,
        zone,
      })),
    ),
  );
}

function formatSelectionLabel(
  selected: ResolvedZone,
  startCell: number,
  endCell: number,
) {
  return `${selected.house.number}동 ${selected.bed.number}다이 ${selected.zone.name} ${formatCells(startCell, endCell)}`;
}
