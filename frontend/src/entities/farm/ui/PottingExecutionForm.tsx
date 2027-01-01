"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { House } from "@/entities/farm/types";
import { isStandardPotSize, POT_SIZE_OPTIONS } from "@/entities/farm/potSizes";
import type {
  FarmPlacementReference,
  FarmPlacementSelection,
} from "@/entities/farm/model/placement";
import { FarmPlacementField } from "@/entities/farm/ui/FarmPlacementPicker";
import { createUuid } from "@/shared/lib/id";
import { useRuntimeContext } from "@/shared/runtime/RuntimeContext";
import { PLACEMENT_TYPE_OPTIONS } from "../placementTypes";
import { Input } from "@/shared/ui/primitives/input";
import { NativeSelect } from "@/shared/ui/primitives/native-select";
import { Textarea } from "@/shared/ui/primitives/textarea";
import { DialogFrame, DialogSection } from "@/shared/ui/DialogFrame";
import { FormField } from "@/shared/ui/FormField";
import { CardFields, CardRow } from "@/shared/ui/CardFields";
import { Button } from "@/shared/ui/primitives/button";

type PottingResultRow = {
  key: string;
  actualQuantity: string;
  potSize: string;
  ageYear: string;
  placementType: string;
  placement: FarmPlacementSelection | null;
};

export type PottingExecutionValues = {
  pottingDate: string;
  results: Array<{
    bedZoneId: number;
    quantity: number;
    potSize?: string;
    ageYear?: number;
    placementType?: string;
    trayCount?: number;
    splitPlacementAllowed: boolean;
    startPosition: number;
    endPosition: number;
    memo?: string;
  }>;
  worker?: string;
  memo?: string;
};

export function PottingExecutionForm({
  houses,
  initialActualQuantity,
  initialAgeYear,
  initialPotSize,
  initialWorker,
  fixedPottingDate,
  formId,
  dialog,
  onError,
  onRecordDirty,
  onSubmit,
}: {
  houses: House[];
  initialActualQuantity?: number | null;
  initialAgeYear?: number | null;
  initialPotSize?: string | null;
  initialWorker?: string | null;
  fixedPottingDate?: string;
  /** For a submit button outside the form. */
  formId?: string;
  /** The window around the form. Left out by a window that holds several of these. */
  dialog?: {
    title: string;
    subject: string;
    context?: string;
    phoneBack: string;
    note?: string;
    submitLabel: string;
    onClose: () => void;
    onDiscard?: () => void;
  };
  /** Takes the messages when there is no `dialog`. */
  onError?: (message: string | null) => void;
  onRecordDirty?: () => void;
  onSubmit: (values: PottingExecutionValues) => Promise<void>;
}) {
  const { businessDate } = useRuntimeContext();
  const ownFormId = useId();
  const [pottingDate, setPottingDate] = useState(
    fixedPottingDate ?? businessDate,
  );
  const [rows, setRows] = useState<PottingResultRow[]>(() => [
    newResultRow(initialActualQuantity, initialPotSize, initialAgeYear),
  ]);
  const [worker, setWorker] = useState(initialWorker ?? "");
  const [memo, setMemo] = useState("");
  const [saving, setSaving] = useState(false);
  const [ownError, setOwnError] = useState<string | null>(null);
  const setError = onError ?? setOwnError;
  const onRecordDirtyRef = useRef(onRecordDirty);
  const potSizes = new Set(rows.map((row) => row.potSize));
  const ageYears = new Set(rows.map((row) => row.ageYear));
  const commonPotSize = potSizes.size === 1 ? (rows[0]?.potSize ?? "") : "";
  const commonPotSizeSelectValue =
    potSizes.size === 1 ? commonPotSize : "INDIVIDUAL";
  const commonAgeYear = ageYears.size === 1 ? (rows[0]?.ageYear ?? "") : "";

  useEffect(() => {
    onRecordDirtyRef.current = onRecordDirty;
  }, [onRecordDirty]);

  useEffect(() => {
    onRecordDirtyRef.current?.();
  }, [memo, pottingDate, rows, worker]);

  async function submit() {
    if (!pottingDate) {
      setError("포트 작업 완료일을 입력해주세요.");
      return;
    }
    const problem = findResultRowProblem(rows);
    if (problem) {
      setError(problem);
      return;
    }
    if (rows.some((row) => row.placementType === "CUSTOM:")) {
      setError("기타 배치 규격명을 입력해주세요.");
      return;
    }
    if (hasOverlappingPlacements(rows)) {
      setError("결과 난 묶음끼리 배치 칸이 겹칩니다.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        pottingDate,
        results: rows.map((row) => ({
          bedZoneId: row.placement!.bedZoneId,
          quantity: Number(row.actualQuantity),
          potSize: row.potSize.trim() || undefined,
          ageYear: row.ageYear ? Number(row.ageYear) : undefined,
          placementType: row.placementType.trim() || undefined,
          splitPlacementAllowed: false,
          startPosition: row.placement!.startPosition,
          endPosition: row.placement!.endPosition,
        })),
        worker: worker.trim() || undefined,
        memo: memo.trim() || undefined,
      });
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "포트 작업을 저장하지 못했습니다.",
      );
    } finally {
      setSaving(false);
    }
  }

  const form = (
    <form
      id={formId ?? ownFormId}
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <CardFields>
        <CardRow columns={2}>
          <FormField label="포트 작업 완료일" required>
            <Input
              disabled={fixedPottingDate != null}
              required
              type="date"
              value={pottingDate}
              onChange={(event) => setPottingDate(event.target.value)}
            />
          </FormField>
          <FormField label="작업자">
            <Input
              value={worker}
              onChange={(event) => setWorker(event.target.value)}
            />
          </FormField>
          <FormField label="전체 결과 화분 크기">
            <NativeSelect
              value={commonPotSizeSelectValue}
              onChange={(event) => {
                const potSize = event.target.value;
                setRows((current) =>
                  current.map((row) => ({ ...row, potSize })),
                );
              }}
            >
              <option disabled value="INDIVIDUAL">
                결과별 설정
              </option>
              {POT_SIZE_OPTIONS.map((option) => (
                <option
                  key={option.value || "unspecified"}
                  value={option.value}
                >
                  {option.label}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          <FormField label="전체 결과 시작 년생">
            <Input
              min={0}
              type="number"
              value={commonAgeYear}
              onChange={(event) => {
                const ageYear = event.target.value;
                setRows((current) =>
                  current.map((row) => ({ ...row, ageYear })),
                );
              }}
            />
          </FormField>
        </CardRow>
      </CardFields>
      {rows.map((row, index) => (
        <DialogSection
          key={row.key}
          title={`결과 ${index + 1}`}
          action={
            rows.length > 1 ? (
              <button
                type="button"
                className="flex size-7 items-center justify-center rounded-sm text-destructive hover:bg-destructive-soft max-lg:size-10"
                aria-label={`결과 ${index + 1} 삭제`}
                onClick={() =>
                  setRows((current) =>
                    current.filter((candidate) => candidate.key !== row.key),
                  )
                }
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null
          }
        >
          <CardFields>
            <CardRow>
              <FarmPlacementField
                dialogDescription="구역을 고른 뒤 포트 작업 결과가 차지할 시작 칸과 끝 칸을 지정하세요."
                dialogTitle={`포트 작업 결과 ${index + 1} 배치 위치`}
                houses={houses}
                referencePlacements={resultReferencePlacements(rows, row.key)}
                value={row.placement}
                onChange={(placement) =>
                  updateRow(setRows, row.key, { placement })
                }
              />
            </CardRow>
            <CardRow columns={2}>
              <FormField label="실제 생성 수량" required>
                <Input
                  min={1}
                  required
                  type="number"
                  value={row.actualQuantity}
                  onFocus={(event) => event.currentTarget.select()}
                  onChange={(event) =>
                    updateRow(setRows, row.key, {
                      actualQuantity: event.target.value,
                    })
                  }
                />
              </FormField>
              <PotSizeField
                value={row.potSize}
                onChange={(potSize) => updateRow(setRows, row.key, { potSize })}
              />
              <FormField label="초기 년생">
                <Input
                  min={0}
                  type="number"
                  value={row.ageYear}
                  onChange={(event) =>
                    updateRow(setRows, row.key, { ageYear: event.target.value })
                  }
                />
              </FormField>
              <PlacementTypeField
                value={row.placementType}
                onChange={(placementType) =>
                  updateRow(setRows, row.key, { placementType })
                }
              />
            </CardRow>
          </CardFields>
        </DialogSection>
      ))}
      <div className="flex items-center justify-between gap-2 pr-1 pl-3 text-sm">
        <span className="text-label">
          생성 수량 합계{" "}
          <b className="text-foreground">
            {resultQuantityTotal(rows).toLocaleString()}개
          </b>
        </span>
        <Button
          variant="ghost"
          className="gap-1 text-primary-strong max-lg:h-10"
          size="sm"
          onClick={() =>
            setRows((current) => [
              ...current,
              newResultRow(
                null,
                potSizes.size === 1 ? commonPotSize : initialPotSize,
                ageYears.size === 1
                  ? commonAgeYear
                    ? Number(commonAgeYear)
                    : null
                  : initialAgeYear,
              ),
            ])
          }
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" /> 난 묶음 추가
        </Button>
      </div>
      <CardFields>
        <CardRow>
          <FormField label="메모">
            <Textarea
              value={memo}
              onChange={(event) => setMemo(event.target.value)}
            />
          </FormField>
        </CardRow>
      </CardFields>
    </form>
  );

  if (!dialog) return form;

  return (
    <DialogFrame
      title={dialog.title}
      context={[dialog.subject, dialog.context].filter(Boolean).join(" · ")}
      width="max-w-3xl"
      phoneBack={dialog.phoneBack}
      form
      saving={saving}
      error={ownError}
      note={dialog.note}
      actions={
        <Button form={ownFormId} type="submit" disabled={saving}>
          {saving ? "처리 중" : dialog.submitLabel}
        </Button>
      }
      onClose={dialog.onClose}
      onDiscard={dialog.onDiscard}
    >
      {form}
    </DialogFrame>
  );
}

export function PotSizeField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <FormField label="화분 크기">
      <NativeSelect
        className="h-9"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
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
      </NativeSelect>
    </FormField>
  );
}

export function PlacementTypeField({
  value,
  onChange,
}: {
  /** In the empty field for a size that is not on the list. */
  value: string;
  onChange: (value: string) => void;
}) {
  const selectValue = value.startsWith("CUSTOM:") ? "CUSTOM" : value;
  return (
    <>
      <FormField label="배치 규격">
        <NativeSelect
          className="h-9"
          value={selectValue}
          onChange={(event) =>
            onChange(
              event.target.value === "CUSTOM" ? "CUSTOM:" : event.target.value,
            )
          }
        >
          <option value="">선택</option>
          {PLACEMENT_TYPE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </NativeSelect>
      </FormField>
      {selectValue === "CUSTOM" ? (
        <FormField label="기타 배치 규격명">
          <Input
            className="h-9"
            required
            value={value.slice(7)}
            onChange={(event) => onChange(`CUSTOM:${event.target.value}`)}
          />
        </FormField>
      ) : null}
    </>
  );
}

function newResultRow(
  quantity: number | null | undefined,
  potSize: string | null | undefined,
  ageYear: number | null | undefined,
): PottingResultRow {
  return {
    key: createUuid(),
    actualQuantity: quantity == null ? "" : String(quantity),
    potSize: potSize ?? "",
    ageYear: ageYear == null ? "" : String(ageYear),
    placementType: "",
    placement: null,
  };
}

function resultReferencePlacements(
  rows: PottingResultRow[],
  currentRowKey: string,
): FarmPlacementReference[] {
  return rows.flatMap((row, index) => {
    if (row.key === currentRowKey || row.placement == null) return [];
    return [
      {
        ...row.placement,
        kind: "RESULT" as const,
        label: `결과 ${index + 1} · ${row.actualQuantity || 0}분`,
      },
    ];
  });
}

function updateRow(
  setRows: Dispatch<SetStateAction<PottingResultRow[]>>,
  key: string,
  patch: Partial<PottingResultRow>,
) {
  setRows((current) =>
    current.map((row) => (row.key === key ? { ...row, ...patch } : row)),
  );
}

/** The first thing missing from the results, naming the result when there are several. */
function findResultRowProblem(rows: PottingResultRow[]) {
  for (const [index, row] of rows.entries()) {
    const name = rows.length > 1 ? `결과 ${index + 1}의 ` : "";
    const quantity = Number(row.actualQuantity);
    if (row.placement == null) return `${name}배치 칸을 선택해주세요.`;
    if (!Number.isInteger(quantity) || quantity < 1)
      return `${name}실제 생성 수량을 1 이상 입력해주세요.`;
    if (row.ageYear) {
      const ageYear = Number(row.ageYear);
      if (!Number.isInteger(ageYear) || ageYear < 0)
        return `${name}초기 년생을 0 이상의 정수로 입력해주세요.`;
    }
  }
  return null;
}

function resultQuantityTotal(rows: PottingResultRow[]) {
  return rows.reduce((total, row) => {
    const quantity = Number(row.actualQuantity);
    return total + (Number.isFinite(quantity) ? quantity : 0);
  }, 0);
}

function hasOverlappingPlacements(rows: PottingResultRow[]) {
  for (let leftIndex = 0; leftIndex < rows.length; leftIndex += 1) {
    const left = rows[leftIndex].placement;
    if (!left) continue;
    for (
      let rightIndex = leftIndex + 1;
      rightIndex < rows.length;
      rightIndex += 1
    ) {
      const right = rows[rightIndex].placement;
      if (
        right &&
        left.bedZoneId === right.bedZoneId &&
        left.startPosition < right.endPosition &&
        right.startPosition < left.endPosition
      ) {
        return true;
      }
    }
  }
  return false;
}
