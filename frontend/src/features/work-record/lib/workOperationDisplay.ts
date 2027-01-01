import type {
  WorkOperation,
  WorkOperationSummary,
} from "@/entities/farm/types";
import { formatShortDate } from "@/shared/lib/dateFormat";

export function workOperationScopeLabel(operation: WorkOperationSummary) {
  const label = {
    NONE: "대상 없음",
    FARM: "농장 전체",
    HOUSE: "동",
    PHYSICAL_BED: "다이",
    BED_ZONE: "논리 구역",
    ORCHID_GROUP: "난 묶음",
    DERIVED_GROUP: "자동 그룹",
    USER_COLLECTION: "사용자 그룹",
    MANUAL_SELECTION: "직접 선택",
    INBOUND_RECORD_SELECTION: "입고 포트 대상",
  }[operation.sourceScopeType];

  return operation.sourceScopeId == null
    ? label
    : `${label} #${operation.sourceScopeId}`;
}

/** The planned day, or `first ~ last` when it takes more than one. */
export function plannedPeriod(
  operation: Pick<WorkOperationSummary, "plannedStartDate" | "plannedEndDate">,
) {
  const from = formatShortDate(operation.plannedStartDate);
  const to = operation.plannedEndDate
    ? formatShortDate(operation.plannedEndDate)
    : from;
  return to === from ? from : `${from} ~ ${to}`;
}

export function operationTotals({ targets }: Pick<WorkOperation, "targets">) {
  const orchidGroups = targets.filter(
    (target) => target.targetReferenceType === "ORCHID_GROUP",
  ).length;
  return {
    orchidGroups,
    inbounds: targets.length - orchidGroups,
    quantity: targets.reduce((sum, target) => sum + target.quantitySnapshot, 0),
  };
}

/** How many targets are in each state; the rare states only when there are any. */
export function progressCounts(progress: WorkOperation["progress"]) {
  return [
    `완료 ${progress.completed}`,
    `진행 ${progress.inProgress}`,
    progress.partial > 0 ? `부분 ${progress.partial}` : null,
    `대기 ${progress.pending}`,
    progress.skipped > 0 ? `건너뜀 ${progress.skipped}` : null,
    progress.failed > 0 ? `실패 ${progress.failed}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}
