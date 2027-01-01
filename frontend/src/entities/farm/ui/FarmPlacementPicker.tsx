"use client";

import type { BedZone, House, PhysicalBed } from "@/entities/farm/types";
import type {
  FarmPlacementReference,
  FarmPlacementSelection,
} from "@/entities/farm/model/placement";
import {
  clampCell,
  withEndCell,
  withStartCell,
  type CellRange,
} from "@/entities/farm/model/cellRange";
import { useFarmBedViewportCache } from "@/entities/farm/model/useFarmBedViewportCache";
import { MapPin, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useMobileLayout } from "@/shared/lib/useMobileLayout";
import { FormField } from "@/shared/ui/FormField";
import { Input } from "@/shared/ui/primitives/input";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  useMarkEntered,
} from "@/shared/ui/primitives/dialog";
import { Button } from "@/shared/ui/primitives/button";
import {
  FarmPlacementBedCarousel,
  buildCellSet,
  buildOccupiedCells,
} from "./FarmPlacementBedCarousel";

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
  const [open, setOpen] = useState(false);

  return (
    <>
      <FormField className={className} label={fieldLabel} hint={hint}>
        <button
          data-control
          className="flex h-10 w-full items-center justify-between gap-2 rounded-md border border-input bg-white px-3 text-left text-sm font-semibold text-foreground transition outline-none hover:border-primary focus:border-primary focus:ring-1 focus:ring-primary"
          type="button"
          onClick={() => setOpen(true)}
        >
          <span className={value ? "" : "text-muted-foreground"}>
            {value?.label ?? buttonPlaceholder}
          </span>
          <MapPin className="h-4 w-4 shrink-0 text-primary" />
        </button>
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
  const occupiedCells = useMemo(
    () =>
      buildOccupiedCells(
        selected?.zone.orchidGroups ?? [],
        occupancyExcludedOrchidGroupIds,
        referencePlacements,
        selected?.zone.id ?? null,
      ),
    [occupancyExcludedOrchidGroupIds, referencePlacements, selected],
  );
  const hasOverlap = [...selectedCells].some((cell) => occupiedCells.has(cell));
  const selectedLabel =
    selected && chosen
      ? formatSelectionLabel(selected, normalizedStart, normalizedEnd)
      : "";
  const { bedOrder, bedsById, loadAround } = useFarmBedViewportCache(
    selected?.bed.id ?? houses[0]?.physicalBeds[0]?.id ?? null,
  );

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
        aria-describedby={undefined}
        className="flex max-h-[90vh] max-w-7xl flex-col overflow-hidden rounded-lg"
        phoneScreen={{ title: dialogTitle }}
        showCloseButton={false}
      >
        <DialogTitle className="sr-only">{dialogTitle}</DialogTitle>
        <header className="flex items-center justify-between border-b border-border px-4 py-2 max-lg:border-b-0 max-lg:px-3 max-lg:pb-0">
          <div className="flex min-w-0 items-center gap-2">
            <h2 className="text-base font-bold text-foreground max-lg:hidden">
              {dialogTitle}
            </h2>
            <p className="text-xs text-muted-foreground">{dialogDescription}</p>
          </div>
          <Button
            variant="outline"
            size="icon-sm"
            className="max-lg:hidden"
            type="button"
            onClick={onClose}
            aria-label="닫기"
          >
            <X className="h-4 w-4" />
          </Button>
        </header>

        <div className="grid min-h-0 flex-1 max-lg:grid-cols-[minmax(0,1fr)] max-lg:grid-rows-[auto_minmax(0,1fr)] lg:grid-cols-[220px_minmax(0,1fr)]">
          <aside className="space-y-4 border-b border-border bg-muted p-4 max-lg:space-y-2 max-lg:p-3 lg:border-r lg:border-b-0">
            <div className="grid grid-cols-3 gap-2">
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

            <div className="rounded-md border border-border bg-white p-3 text-xs text-[#425047] max-lg:px-3 max-lg:py-2 max-lg:text-sm">
              <p className="font-bold">
                {selectedLabel ||
                  (selected
                    ? "시작 칸과 끝 칸을 차례로 누르세요."
                    : "선택 가능한 구역 없음")}
              </p>
              <p className="mt-1 text-muted-foreground max-lg:hidden">
                초록색은 선택 범위, 노란색은 원본 난 묶음 위치, 흰색은 빈 칸,
                회색은 이미 사용 중인 칸입니다.
              </p>
              {hasOverlap ? (
                <p className="mt-2 font-bold text-[#b42318] max-lg:mt-1">
                  선택 범위가 기존 난 묶음과 겹칩니다.
                </p>
              ) : null}
            </div>
          </aside>

          <div className="min-h-0 overflow-y-auto p-4 max-lg:overscroll-contain max-lg:px-3 max-lg:pt-0 max-lg:pb-3">
            {houses.length > 0 ? (
              <FarmPlacementBedCarousel
                excludeOrchidGroupId={excludeOrchidGroupId}
                excludeOrchidGroupIds={excludeOrchidGroupIds}
                hiddenOrchidGroupIds={hiddenOrchidGroupIds}
                bedOrder={bedOrder}
                bedsById={bedsById}
                referencePlacements={referencePlacements}
                initialBedZoneId={mobile ? initialBedZoneId : null}
                selectedBedZoneId={chosen ? (selected?.zone.id ?? null) : null}
                selectedCells={selectedCells}
                onViewportIndexChange={loadAround}
                onSelectCell={selectCell}
              />
            ) : (
              <div className="rounded-md border border-dashed border-[#d7ddd4] p-8 text-center text-sm text-muted-foreground">
                선택 가능한 배치 구역이 없습니다.
              </div>
            )}
          </div>
        </div>

        <footer className="flex items-center justify-end gap-2 border-t border-border px-4 py-3 max-lg:pb-[max(0.75rem,env(safe-area-inset-bottom))] max-lg:[&>button]:h-12 max-lg:[&>button]:flex-1">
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
        </footer>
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
    <FormField label={label}>
      <Input
        max={max}
        min={min}
        type="number"
        value={draft ?? value ?? ""}
        onBlur={() => {
          if (draft?.trim()) onChange(Number(draft));
          setDraft(null);
        }}
        onChange={(event) => {
          // Only typing has an inputType; the spin buttons and arrow keys apply at once.
          if ((event.nativeEvent as InputEvent).inputType) {
            setDraft(event.target.value);
          } else {
            setDraft(null);
            onChange(Number(event.target.value));
          }
        }}
      />
    </FormField>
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
  return `${selected.house.number}동 ${selected.bed.number}다이 ${selected.zone.name} ${startCell}-${endCell}칸`;
}
