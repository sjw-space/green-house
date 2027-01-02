"use client";

import {
  DialogFrame,
  DialogFrameLayout,
  DialogNotice,
  type DialogFact,
} from "@/shared/ui/DialogFrame";
import { CardFields, CardRow } from "@/shared/ui/CardFields";
import type { House, OrchidGroup, WorkOperation } from "@/entities/farm/types";
import type { FarmPlacementReference } from "@/entities/farm/model/placement";
import {
  WorkRecordVarietyNavigation,
  type WorkRecordNavigationItem,
} from "../../common/WorkRecordVarietyNavigation";
import type { StructureChangeExecutionPayload } from "../../../api/workRecordApi";
import { TextField } from "../../common/FormFields";
import { StructureChangeResultFields } from "./StructureChangeResultFields";
import { StructureChangeSourceFields } from "./StructureChangeSourceFields";
import {
  sourceLocationLabel,
  type ResultRow,
  type StructureChangeOperation,
} from "../../../model/work-types/structure-change/structureChangeExecutionModel";
import { allocateMovementQuantities } from "../../../model/work-types/structure-change/movementQuantityAllocation";
import { useStructureChangeExecution } from "../../../model/work-types/structure-change/useStructureChangeExecution";
import { Button } from "@/shared/ui/primitives/button";

export function StructureChangeExecutionDialog({
  houses,
  orchidGroups,
  operation,
  recordMode = false,
  closeAfterSubmit = true,
  active = true,
  embedded = false,
  workTypeName,
  varietyName,
  recordNavigation,
  hiddenOtherVarietySourceIds = [],
  otherVarietyReferences = [],
  onRecordDirty,
  onResultRowsChange,
  onClose,
  onSaved,
  onSubmitRecord,
}: {
  houses: House[];
  orchidGroups: OrchidGroup[];
  operation: StructureChangeOperation;
  recordMode?: boolean;
  closeAfterSubmit?: boolean;
  active?: boolean;
  /** A pane of the window that holds one per variety. */
  embedded?: boolean;
  workTypeName?: string;
  /** Shown in place of the instructions. */
  varietyName?: string;
  recordNavigation?: {
    activeKey: string;
    allCompleted: boolean;
    items: WorkRecordNavigationItem[];
    saving: boolean;
    onSave: () => Promise<void>;
    onSelect: (key: string) => void;
  };
  hiddenOtherVarietySourceIds?: number[];
  otherVarietyReferences?: FarmPlacementReference[];
  onRecordDirty?: () => void;
  onResultRowsChange?: (rows: ResultRow[]) => void;
  onClose: () => void;
  onSaved?: (operation: WorkOperation) => void;
  onSubmitRecord?: (payload: StructureChangeExecutionPayload) => Promise<void>;
}) {
  const form = useStructureChangeExecution({
    closeAfterSubmit,
    onClose,
    onRecordDirty,
    onResultRowsChange,
    onSaved,
    onSubmitRecord,
    operation,
    orchidGroups,
    recordMode,
  });
  const movement = operation.workTypeCode === "MOVEMENT";
  const quantityDifference = form.totalResult - form.totalInput;
  const quantityDifferenceLabel = movement
    ? "폐기"
    : quantityDifference > 0
      ? "증식"
      : "손실";
  const quantityDifferenceValue = movement
    ? Math.max(0, -quantityDifference)
    : Math.abs(quantityDifference);
  const selectedGroupsById = new Map(
    form.selectedSources.map(({ group }) => [group.id, group]),
  );
  const movementBreakdown =
    movement && quantityDifferenceValue > 0
      ? allocateMovementQuantities(
          form.selectedSources.map(({ group }) => ({
            sourceOrchidGroupId: group.id,
            inputQuantity: Number(form.inputQuantities[group.id] || 0),
          })),
          form.totalResult,
        ).map((allocation) => ({
          group: selectedGroupsById.get(allocation.sourceOrchidGroupId)!,
          selectedQuantity: allocation.inputQuantity,
          movedQuantity: allocation.movedQuantity,
          discardQuantity: allocation.discardQuantity,
        }))
      : [];

  const quantityFacts: DialogFact[] = [
    { label: movement ? "선별 대상" : "투입", value: `${form.totalInput}분` },
    {
      label: quantityDifferenceLabel,
      value: `${quantityDifferenceValue}분`,
      tone:
        quantityDifferenceValue > 0
          ? quantityDifferenceLabel === "증식"
            ? "good"
            : "bad"
          : "default",
    },
    { label: movement ? "실제 이동" : "결과", value: `${form.totalResult}분` },
  ];
  const layout = {
    title: recordMode
      ? `${workTypeName ?? operation.workType} 작업 결과 입력`
      : `${operation.workType} 실행 회차 등록`,
    context:
      varietyName ??
      (movement
        ? "이동하지 않을 수량을 먼저 폐기하고 남은 수량을 옮깁니다."
        : recordMode
          ? "선택한 모든 원본과 생성할 결과를 한 번에 입력하세요."
          : "계획 대상에서 자동으로 채웠습니다. 다른 점만 고치세요."),
    facts: quantityFacts,
    saving: form.saving || recordNavigation?.saving,
    error: form.error,
    note:
      recordNavigation && !recordNavigation.allCompleted
        ? "모든 품종을 입력하면 저장할 수 있습니다."
        : undefined,
    tabs:
      recordMode && recordNavigation ? (
        <WorkRecordVarietyNavigation
          activeKey={recordNavigation.activeKey}
          items={recordNavigation.items}
          onSelect={recordNavigation.onSelect}
        />
      ) : null,
    actions: (
      <>
        <Button
          variant={recordNavigation ? "outline" : "default"}
          disabled={form.saving || form.availableSources.length === 0}
          onClick={() => void form.submit()}
        >
          {form.saving
            ? "처리 중"
            : recordMode && recordNavigation
              ? "현재 품종 입력 완료"
              : recordMode
                ? "작업 기록 저장"
                : "이번 실행 저장"}
        </Button>
        {recordMode && recordNavigation ? (
          <Button
            disabled={recordNavigation.saving || !recordNavigation.allCompleted}
            onClick={() => {
              void recordNavigation.onSave().catch((cause: unknown) => {
                form.reportError(cause, "작업 기록을 저장하지 못했습니다.");
              });
            }}
          >
            {recordNavigation.saving ? "저장 중" : "전체 작업 기록 저장"}
          </Button>
        ) : null}
      </>
    ),
    children: (
      <>
        <StructureChangeSourceFields
          availableSources={form.availableSources}
          houses={houses}
          inputQuantities={form.inputQuantities}
          recordMode={recordMode}
          releasedPlacements={form.releasedPlacements}
          selectedSourceIds={form.selectedSourceIds}
          totalInput={form.totalInput}
          onChangeInputQuantity={form.changeInputQuantity}
          onChangeReleasedPlacement={form.changeReleasedPlacement}
          onToggleSource={form.toggleSource}
        />

        <StructureChangeResultFields
          commonAgeYear={form.commonAgeYear}
          commonPotSize={form.commonPotSize}
          houses={houses}
          inputQuantities={form.inputQuantities}
          operation={operation}
          orchidGroups={orchidGroups}
          releasedPlacements={form.releasedPlacements}
          hiddenOtherVarietySourceIds={hiddenOtherVarietySourceIds}
          rows={form.rows}
          otherVarietyReferences={otherVarietyReferences}
          savedResultReferences={form.savedResultReferences}
          selectedSources={form.selectedSources}
          onAdd={form.addResult}
          onChange={form.patchRow}
          onRemove={form.removeResult}
          onSetAllAgeYears={form.setAllAgeYears}
          onSetAllPotSizes={form.setAllPotSizes}
        />

        <CardFields>
          <CardRow columns={2}>
            <TextField
              label={recordMode ? "작업일" : "이번 실행 완료일"}
              max={form.today}
              required
              type="date"
              value={form.completedDate}
              onChange={form.setCompletedDate}
            />
            <TextField
              label="작업자"
              value={form.worker}
              onChange={form.setWorker}
            />
          </CardRow>
          <CardRow>
            <TextField label="메모" value={form.memo} onChange={form.setMemo} />
          </CardRow>
        </CardFields>
        {movement && quantityDifferenceValue > 0 ? (
          <DialogNotice tone="warning">
            <p className="font-semibold">
              이동 후 남은 난은 폐기로 기록됩니다.
            </p>
            <p className="mt-0.5 text-meta">
              상태가 좋은 {form.totalResult}분을 먼저 이동하고, 원래 자리에 남은{" "}
              {quantityDifferenceValue}분을 원본별 선별 수량에 비례해 자동
              배분하여 폐기합니다. 두 작업은 하나의 처리 단위로 저장되며 이동
              작업을 취소할 때 함께 되돌립니다.
            </p>
            <ul className="mt-1.5 divide-y divide-warning-border border-t border-warning-border text-meta">
              {movementBreakdown.map((item) => (
                <li
                  className="flex flex-wrap justify-between gap-2 py-1"
                  key={item.group.id}
                >
                  <span>
                    {item.group.varietyName} · {sourceLocationLabel(item.group)}
                  </span>
                  <span className="font-semibold">
                    선별 {item.selectedQuantity} · 폐기 {item.discardQuantity} ·
                    이동 {item.movedQuantity}분
                  </span>
                </li>
              ))}
            </ul>
          </DialogNotice>
        ) : null}
      </>
    ),
  };

  if (embedded) {
    // Record mode keeps one pane per variety mounted inside the parent dialog
    // so drafts survive switching; only the active pane is visible.
    return (
      <div className={active ? "contents" : "hidden"}>
        <DialogFrameLayout {...layout} phoneBack="작업 등록" />
      </div>
    );
  }

  return (
    <DialogFrame
      {...layout}
      width="max-w-5xl"
      phoneBack="작업 상세"
      form
      onClose={onClose}
    />
  );
}
