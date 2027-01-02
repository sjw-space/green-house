"use client";

import { FormEvent, useId, useMemo, useRef, useState } from "react";
import type {
  BedZone,
  House,
  OrchidGroup,
  VarietyOption,
} from "@/entities/farm/types";
import { isStandardPotSize, POT_SIZE_OPTIONS } from "@/entities/farm/potSizes";
import {
  buildOccupiedCells,
  findFirstAvailableSingleSlot,
  findBedZone,
  endCellToPosition,
  normalizeCellRange,
  nullableNumber,
  nullableText,
  positionToEndCell,
  rangeHasOccupiedCell,
  positionToStartCell,
  resolveMaxCell,
  startCellToPosition,
} from "../../lib/orchidManagementUtils";
import type {
  CellRange,
  MapCellRangePick,
  OrchidFormDraft,
  MutationPayload,
  OrchidFormState,
} from "../../model/types";
import MapSidePanel, { PanelWarning } from "./MapSidePanel";
import TextField, { MemoField, SelectField } from "./TextField";
import VarietySearchSelect from "./VarietySearchSelect";
import {
  CardCell,
  CardFields,
  CardHint,
  CardRow,
} from "@/shared/ui/CardFields";
import { InlineError } from "@/shared/ui/InlineError";
import { Button } from "@/shared/ui/primitives/button";

export default function OrchidGroupForm({
  initialValue,
  house,
  mode,
  saving,
  targetZone,
  mapCellRangePick,
  draft,
  errorMessage,
  onCancel,
  onDraftChange,
  onSyncMapCellRangePick,
  onSubmit,
}: {
  initialValue: OrchidGroup | null;
  house: House;
  mode: "CREATE" | "EDIT";
  saving: boolean;
  targetZone: BedZone | null;
  mapCellRangePick: MapCellRangePick;
  draft?: OrchidFormDraft | null;
  errorMessage: string | null;
  onCancel: () => void;
  onDraftChange?: (draft: OrchidFormDraft) => void;
  onSyncMapCellRangePick: (range: CellRange) => void;
  onSubmit: (payload: MutationPayload) => Promise<void>;
}) {
  const initialVariety = useMemo<VarietyOption | null>(
    () =>
      initialValue?.varietyId != null
        ? {
            id: initialValue.varietyId,
            genus: initialValue.genus ?? "",
            name: initialValue.varietyName,
            defaultPotSize: null,
            active: true,
          }
        : null,
    [initialValue],
  );

  const mapTargetZone =
    mapCellRangePick.targetBedZoneId != null
      ? (findBedZone(house, mapCellRangePick.targetBedZoneId)?.zone ?? null)
      : null;
  const activeZone = mapTargetZone ?? targetZone;

  const defaultPlacement = useMemo(
    () =>
      mode === "CREATE" && activeZone
        ? findFirstAvailableSingleSlot(house, activeZone.id)
        : null,
    [activeZone, house, mode],
  );

  const [form, setForm] = useState<OrchidFormState>(
    () =>
      draft?.form ??
      createInitialFormState(mode, initialValue, defaultPlacement),
  );
  const [selectedVariety, setSelectedVariety] = useState<VarietyOption | null>(
    draft?.selectedVariety ?? initialVariety,
  );
  const maxCell = useMemo(
    () => resolveMaxCell(house, activeZone?.id ?? null),
    [activeZone, house],
  );
  const excludedOrchidGroupId =
    mode === "EDIT" ? (initialValue?.id ?? null) : null;
  const occupiedCells = useMemo(
    () =>
      buildOccupiedCells(
        activeZone?.orchidGroups ?? [],
        excludedOrchidGroupId,
        maxCell,
      ),
    [activeZone, excludedOrchidGroupId, maxCell],
  );
  const formId = useId();
  const cellsTypedRef = useRef(false);
  const [ignoredMapPickVersion, setIgnoredMapPickVersion] = useState(0);
  const [
    correctionConfirmedMapPickVersion,
    setCorrectionConfirmedMapPickVersion,
  ] = useState<number | null>(null);
  const correctionSaveConfirmed =
    correctionConfirmedMapPickVersion === mapCellRangePick.version;
  const mapPickedRange =
    activeZone != null &&
    mapCellRangePick.targetBedZoneId === activeZone.id &&
    mapCellRangePick.startCell != null &&
    mapCellRangePick.endCell != null &&
    mapCellRangePick.version > ignoredMapPickVersion
      ? {
          startPosition: String(mapCellRangePick.startCell),
          endPosition: String(mapCellRangePick.endCell),
        }
      : null;
  const startPositionValue =
    mapPickedRange?.startPosition ?? form.startPosition;
  const endPositionValue = mapPickedRange?.endPosition ?? form.endPosition;
  const normalizedRange = normalizeCellRange(
    startPositionValue,
    endPositionValue,
    maxCell,
  );
  const rangeBlocked = rangeHasOccupiedCell({
    startCell: normalizedRange.startCell,
    endCell: normalizedRange.endCell,
    occupiedCells,
  });
  const submitBlocked = mode === "EDIT" && rangeBlocked;

  function saveFormDraft(next: OrchidFormState, nextVariety = selectedVariety) {
    setCorrectionConfirmedMapPickVersion(null);
    setForm(next);
    onDraftChange?.({ form: next, selectedVariety: nextVariety });
  }

  function updateField<K extends keyof OrchidFormState>(
    field: K,
    value: OrchidFormState[K],
  ) {
    const next = { ...form, [field]: value };
    saveFormDraft(next);
  }

  /** Typing replaces what was picked on the map, both cells of it. */
  function typeCells(startPosition: string, endPosition: string) {
    cellsTypedRef.current = true;
    setIgnoredMapPickVersion(mapCellRangePick.version);
    saveFormDraft({ ...form, startPosition, endPosition });
  }

  function commitCellRange() {
    if (!activeZone || !cellsTypedRef.current) {
      return;
    }
    cellsTypedRef.current = false;
    const { startCell, endCell } = normalizedRange;
    saveFormDraft({
      ...form,
      startPosition: String(startCell),
      endPosition: String(endCell),
    });
    onSyncMapCellRangePick({
      targetBedZoneId: activeZone.id,
      startCell,
      endCell,
    });
  }

  function handleSelectVariety(option: VarietyOption) {
    setSelectedVariety(option);
    const next = {
      ...form,
      varietyId: String(option.id),
      varietyQuery: option.name,
      genus: option.genus,
      varietyName: option.name,
      potSize: form.potSize || option.defaultPotSize || "",
    };
    saveFormDraft(next, option);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.varietyId || !activeZone || submitBlocked) {
      return;
    }
    if (mode === "EDIT" && !correctionSaveConfirmed) {
      setCorrectionConfirmedMapPickVersion(mapCellRangePick.version);
      return;
    }
    const range = normalizeCellRange(
      startPositionValue,
      endPositionValue,
      maxCell,
    );

    void onSubmit({
      bedZoneId: activeZone.id,
      varietyId: Number(form.varietyId),
      quantity: Number(form.quantity),
      potSize: nullableText(form.potSize),
      ageYear: nullableNumber(form.ageYear),
      status: form.status.trim(),
      placementType: nullableText(form.placementType),
      trayCount: null,
      splitPlacementAllowed: form.splitPlacementAllowed,
      startPosition: startCellToPosition(String(range.startCell)),
      endPosition: endCellToPosition(String(range.endCell)),
      memo: nullableText(form.memo),
    });
  }

  return (
    <MapSidePanel
      title={
        mode === "CREATE"
          ? initialValue
            ? "난 묶음 복사"
            : "난 묶음 추가"
          : "난 묶음 보정"
      }
      context={initialValue?.varietyName}
      closeDisabled={saving}
      error={
        errorMessage || (mode === "EDIT" && correctionSaveConfirmed) ? (
          <div className="space-y-2">
            {mode === "EDIT" && correctionSaveConfirmed ? (
              <PanelWarning>
                보정은 작업 이력이 남지 않아 추후 문제가 될 수 있습니다. 그래도
                보정하시겠다면 다시 한번 저장을 눌러주세요.
              </PanelWarning>
            ) : null}
            <InlineError>{errorMessage}</InlineError>
          </div>
        ) : null
      }
      actions={
        <Button
          disabled={saving || !activeZone || !form.varietyId || submitBlocked}
          form={formId}
          type="submit"
        >
          {saving ? "저장 중..." : mode === "EDIT" ? "보정 저장" : "저장"}
        </Button>
      }
      onClose={onCancel}
    >
      <form id={formId} className="space-y-3" onSubmit={handleSubmit}>
        <CardFields>
          <CardRow>
            <CardCell
              label={
                <>
                  품종
                  <span aria-hidden="true" className="text-destructive">
                    {" "}
                    *
                  </span>
                </>
              }
            >
              <VarietySearchSelect
                disabled={saving}
                selectedVariety={selectedVariety}
                onSelect={handleSelectVariety}
              />
            </CardCell>
          </CardRow>
          <CardRow columns={2}>
            <TextField
              label="수량"
              required
              type="number"
              value={form.quantity}
              onChange={(value) => updateField("quantity", value)}
            />
            <TextField
              label="초기 년생"
              type="number"
              value={form.ageYear}
              onChange={(value) => updateField("ageYear", value)}
            />
          </CardRow>
          <CardRow>
            <PotSizeField
              value={form.potSize}
              onChange={(value) => updateField("potSize", value)}
            />
            <SelectField
              label="상태"
              value={form.status}
              onChange={(value) => updateField("status", value)}
            >
              <option value="정상">정상</option>
              <option value="주의">주의</option>
              <option value="이상">이상</option>
              <option value="판매 가능">판매 가능</option>
            </SelectField>
          </CardRow>
        </CardFields>
        <div>
          <CardFields>
            <CardRow>
              <CardCell label="배치 칸">
                {activeZone ? (
                  <span className="font-semibold text-foreground">
                    {activeZone.houseNumber}동 {activeZone.physicalBedNumber}
                    다이 {activeZone.name}
                  </span>
                ) : (
                  <span className="text-muted-foreground">
                    배치도에서 누르세요
                  </span>
                )}
              </CardCell>
            </CardRow>
            <CardRow columns={2}>
              <TextField
                label="시작 칸"
                max={maxCell}
                min={1}
                step={1}
                type="number"
                value={startPositionValue}
                onBlur={commitCellRange}
                onChange={(value) => typeCells(value, endPositionValue)}
              />
              <TextField
                label="끝 칸"
                max={maxCell}
                min={1}
                step={1}
                type="number"
                value={endPositionValue}
                onBlur={commitCellRange}
                onChange={(value) => typeCells(startPositionValue, value)}
              />
            </CardRow>
            <CardRow>
              <SelectField
                label="배치 규격"
                value={resolvePlacementSelectValue(form.placementType)}
                onChange={(value) =>
                  updateField(
                    "placementType",
                    value === "CUSTOM" ? "CUSTOM:" : value,
                  )
                }
              >
                <option value="">선택</option>
                <option value="TRAY_12">12구 트레이</option>
                <option value="TRAY_15">15구 트레이</option>
                <option value="TRAY_20">20구 트레이</option>
                <option value="TRAY_24">24구 트레이</option>
                <option value="SINGLE_POT">단독 화분</option>
                <option value="HANGING">행잉</option>
                <option value="CUSTOM">기타</option>
              </SelectField>
              {form.placementType.startsWith("CUSTOM:") ? (
                <TextField
                  label="기타 배치 규격명"
                  required
                  value={form.placementType.slice(7)}
                  onChange={(value) =>
                    updateField("placementType", `CUSTOM:${value}`)
                  }
                />
              ) : null}
            </CardRow>
          </CardFields>
          <CardHint>
            {activeZone
              ? "배치도의 다른 칸을 누르면 바뀝니다."
              : "배치도에서 빈 칸을 시작 칸, 끝 칸 순서로 누르면 여기에 들어옵니다."}
          </CardHint>
          {rangeBlocked ? (
            <div className="mt-1.5">
              <PanelWarning>
                선택 범위 중간에 이미 배치된 난 묶음이 있습니다.
              </PanelWarning>
            </div>
          ) : null}
        </div>
        <CardFields>
          <CardRow>
            <MemoField
              value={form.memo}
              onChange={(value) => updateField("memo", value)}
            />
          </CardRow>
        </CardFields>
      </form>
    </MapSidePanel>
  );
}

function resolvePlacementSelectValue(value: string) {
  return value.startsWith("CUSTOM:") ? "CUSTOM" : value;
}

function createInitialFormState(
  mode: "CREATE" | "EDIT",
  initialValue: OrchidGroup | null,
  defaultPlacement: { startPosition: number; endPosition: number } | null,
): OrchidFormState {
  return {
    varietyId: initialValue?.varietyId ? String(initialValue.varietyId) : "",
    varietyQuery: "",
    genus: initialValue?.genus ?? "",
    varietyName: initialValue?.varietyName ?? "",
    quantity: initialValue ? String(initialValue.quantity) : "1",
    potSize: initialValue?.potSize ?? "",
    ageYear: initialValue?.ageYear ? String(initialValue.ageYear) : "",
    status: initialValue?.status ?? "정상",
    placementType: initialValue?.placementType ?? "",
    trayCount: initialValue?.trayCount ? String(initialValue.trayCount) : "",
    splitPlacementAllowed: initialValue?.splitPlacementAllowed ?? false,
    startPosition:
      mode === "EDIT" && initialValue?.startPosition != null
        ? positionToStartCell(initialValue.startPosition)
        : defaultPlacement != null
          ? String(defaultPlacement.startPosition)
          : "",
    endPosition:
      mode === "EDIT" && initialValue?.endPosition != null
        ? positionToEndCell(initialValue.endPosition)
        : defaultPlacement != null
          ? String(defaultPlacement.endPosition)
          : "",
    memo: initialValue?.memo ?? "",
  };
}

function PotSizeField({
  onChange,
  value,
}: {
  onChange: (value: string) => void;
  value: string;
}) {
  return (
    <SelectField label="화분 크기" value={value} onChange={onChange}>
      {!isStandardPotSize(value) ? (
        <option disabled value={value}>
          검수 필요: {value}
        </option>
      ) : null}
      {POT_SIZE_OPTIONS.map((option) => (
        <option key={option.value || "unspecified"} value={option.value}>
          {option.label}
        </option>
      ))}
    </SelectField>
  );
}
