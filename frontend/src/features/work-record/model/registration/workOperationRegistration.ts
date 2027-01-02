import type { WorkType } from "@/entities/farm/types";
import {
  isVisibleWorkRecordField,
  type WorkRecordField,
} from "@/entities/farm/workTypes";
import type {
  CompletedWorkOperationPayload,
  WorkOperationFormState,
} from "../types";
import { getWorkTypeDefinition } from "../work-types/workTypeDefinition";

export type WorkRegistrationMode = "RECORD" | "PLAN";

/** Named after the group it is for, when the targets are a group. */
export function buildWorkTitle(workType: WorkType, groupLabel: string | null) {
  return groupLabel
    ? `${groupLabel} ${workType.name}`
    : `${workType.name} 작업`;
}

export function createInitialWorkOperationForm(
  businessDate: string,
  workType?: WorkType,
): WorkOperationFormState {
  return {
    workTypeId: workType ? String(workType.id) : "",
    sourceScopeType: "MANUAL_SELECTION",
    derivedGroupKey: "",
    collectionId: "",
    title: workType ? buildWorkTitle(workType, null) : "기간 작업",
    plannedStartDate: businessDate,
    plannedEndDate: "",
    materialName: "",
    dilutionRatio: "",
    quantity: "",
    worker: "",
    memo: "",
  };
}

export function getSaveUnavailableReason({
  form,
  registrationMode,
  selectedWorkType,
  targetCount,
  targetsLoading,
}: {
  form: WorkOperationFormState;
  registrationMode: WorkRegistrationMode;
  selectedWorkType?: WorkType;
  targetCount: number;
  targetsLoading: boolean;
}) {
  if (!selectedWorkType) return "작업 유형을 고르면 저장할 수 있습니다.";
  const { recordResult, targetSource, workflow } =
    getWorkTypeDefinition(selectedWorkType);
  const then =
    registrationMode === "RECORD" && recordResult
      ? "결과를 입력할 수 있습니다."
      : "저장할 수 있습니다.";
  if (targetsLoading) return "대상을 불러오는 중입니다.";
  if (targetCount === 0)
    return targetSource === "INBOUND_RECORD"
      ? `입고 기록을 고르면 ${then}`
      : `난 묶음을 고르면 ${then}`;
  if (workflow === "GENERIC" && !form.title.trim())
    return `작업명을 입력하면 ${then}`;
  if (!form.plannedStartDate)
    return registrationMode === "RECORD"
      ? `작업일을 입력하면 ${then}`
      : `시작일을 입력하면 ${then}`;
  return null;
}

/** Work that changes the groups is saved as one work for each variety. */
export function countAutoSplitWorks(
  targets: { varietyId?: number | null; varietyName: string }[],
  selectedWorkType?: WorkType,
) {
  if (getWorkTypeDefinition(selectedWorkType).workflow === "GENERIC") return 0;
  return new Set(
    targets.map(({ varietyId, varietyName }) =>
      varietyId == null ? `name:${varietyName}` : `id:${varietyId}`,
    ),
  ).size;
}

/** Work that changes the groups takes its amounts with the result instead. */
export function isWorkFieldShown(workType: WorkType, field: WorkRecordField) {
  return (
    isVisibleWorkRecordField(workType.template, field) &&
    (field !== "quantity" ||
      getWorkTypeDefinition(workType).workflow === "GENERIC")
  );
}

/** Without what was typed for another work type and is out of sight now. */
export function getVisibleWorkDetails(
  form: WorkOperationFormState,
  workType: WorkType,
) {
  const shown = (field: "materialName" | "dilutionRatio" | "quantity") =>
    isWorkFieldShown(workType, field) ? form[field].trim() || null : null;
  return {
    materialName: shown("materialName"),
    dilutionRatio: shown("dilutionRatio"),
    quantity: shown("quantity"),
  };
}

export function buildCompletedRecordPayload(
  form: WorkOperationFormState,
  orchidGroupIds: number[],
  workType: WorkType,
): CompletedWorkOperationPayload {
  return {
    workTypeId: workType.id,
    workDate: form.plannedStartDate,
    orchidGroupIds,
    ...getVisibleWorkDetails(form, workType),
    worker: form.worker.trim() || null,
    memo: form.memo.trim() || null,
  };
}
