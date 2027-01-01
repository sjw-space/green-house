import type { WorkOperation } from "@/entities/farm/types";
import { workOperationScopeLabel } from "../../lib/workOperationDisplay";
import { getWorkExecutionKind } from "../../model/work-types/workTypeDefinition";
import { StatusBadge } from "@/shared/ui/StatusBadge";
import {
  targetStatusLabel,
  targetStatusTone,
} from "../common/workOperationLabels";
import { formatDateTime } from "./WorkOperationExecutionContent";
import { EmptyText, SectionTitle } from "./WorkOperationDetailText";

export function TargetCompletionHistory({
  operation,
}: {
  operation: WorkOperation;
}) {
  const completedTargets = operation.targets.filter(
    (target) =>
      target.completedAt != null ||
      target.executionStatus === "SKIPPED" ||
      target.executionStatus === "CANCELED",
  );

  if (completedTargets.length === 0) {
    if (operation.actualEndAt) {
      return (
        <p className="mt-3 rounded-md border border-border bg-white p-3 text-sm text-foreground-subtle lg:mt-1 lg:border-0 lg:p-0">
          전체 작업 완료 · {formatDateTime(operation.actualEndAt)}
        </p>
      );
    }
    return <EmptyText>아직 기록된 실행 또는 완료 내역이 없습니다.</EmptyText>;
  }

  return (
    <ol className="mt-3 max-h-96 space-y-2 overflow-y-auto pr-1 lg:mt-1 lg:max-h-none lg:space-y-0 lg:pr-0">
      {completedTargets.map((target) => (
        <li
          className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-white p-3 lg:rounded-none lg:border-0 lg:border-b lg:border-border-subtle lg:px-0 lg:py-2"
          key={targetKey(target)}
        >
          <div>
            <p className="text-sm font-bold text-foreground">
              {targetTitle(target)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground lg:mt-0 lg:text-meta">
              {target.completedAt
                ? `${formatDateTime(target.completedAt)} 완료`
                : targetStatusLabel(target.executionStatus)}
              {target.worker ? ` · ${target.worker}` : ""}
            </p>
          </div>
          <TargetStatusBadge status={target.executionStatus} />
        </li>
      ))}
    </ol>
  );
}

export function TargetsTab({
  operation,
  actionLoading,
  onTargetAction,
  onExecuteTarget,
  onRequestTargetCompletion,
}: {
  operation: WorkOperation;
  actionLoading: boolean;
  onTargetAction: (
    targetId: number,
    action: "start" | "complete" | "skip",
  ) => void;
  onExecuteTarget?: (target: WorkOperation["targets"][number]) => void;
  onRequestTargetCompletion: (targetId: number) => void;
}) {
  const executionKind = getWorkExecutionKind(operation.workTypeWorkflow);
  const structureChange =
    executionKind === "STRUCTURE_CHANGE" || executionKind === "MOVEMENT";
  const potting = executionKind === "POTTING";

  return (
    <div>
      <SectionTitle>대상 선택</SectionTitle>
      <dl className="mt-3 grid gap-3 rounded-md border border-border bg-white p-3 sm:grid-cols-2 lg:mt-2 lg:rounded-none lg:border-0 lg:p-0">
        <div>
          <dt className="text-xs font-semibold text-muted-foreground lg:text-meta lg:font-normal">
            선택 방식
          </dt>
          <dd className="mt-1 text-sm font-bold text-foreground lg:mt-0 lg:font-normal">
            {workOperationScopeLabel(operation)}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-muted-foreground lg:text-meta lg:font-normal">
            포함 대상
          </dt>
          <dd className="mt-1 text-sm font-bold text-foreground lg:mt-0 lg:font-normal">
            {operation.targets.length}건
          </dd>
        </div>
      </dl>

      <div className="mt-5 flex items-center justify-between gap-3 lg:mt-3 lg:justify-start lg:gap-1 lg:border-t lg:border-border-subtle lg:pt-3">
        <SectionTitle>포함된 난 묶음</SectionTitle>
        <span className="text-xs font-semibold text-muted-foreground lg:text-sm lg:font-normal lg:text-foreground-subtle">
          {operation.targets.length}건
        </span>
      </div>
      {operation.targets.length > 0 ? (
        <div className="mt-3 max-h-96 overflow-y-auto rounded-md border border-border bg-white lg:mt-1 lg:max-h-none lg:rounded-none lg:border-0">
          {operation.targets.map((target) => {
            const opensDedicatedExecution =
              target.availableActions.includes("EXECUTE") &&
              !structureChange &&
              !potting;
            const canComplete = target.availableActions.includes("COMPLETE");
            return (
              <div
                className="flex flex-wrap items-center gap-2 border-b border-border-subtle px-3 py-3 last:border-b-0 lg:gap-1.5 lg:px-0 lg:py-2 lg:last:border-b"
                key={targetKey(target)}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground max-lg:line-clamp-2 max-lg:whitespace-normal">
                    {targetTitle(target)}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground lg:mt-0 lg:text-meta">
                    {targetLocation(target)} · 계획 {target.quantitySnapshot}분
                    {target.processedQuantity > 0
                      ? ` · 작업 ${target.processedQuantity}분 · 잔여 ${target.remainingQuantity}분`
                      : ""}
                    {target.completedAt
                      ? ` · 완료 ${formatDateTime(target.completedAt)}`
                      : ""}
                  </p>
                </div>
                <TargetStatusBadge status={target.executionStatus} />
                {/* Phones: the buttons take their own row under the name. */}
                <div className="flex w-full gap-2 empty:hidden lg:contents">
                  {target.id != null &&
                  target.availableActions.includes("START") ? (
                    <TargetAction
                      label="시작"
                      disabled={actionLoading}
                      onClick={() => onTargetAction(target.id!, "start")}
                    />
                  ) : null}
                  {target.id != null &&
                  (canComplete || opensDedicatedExecution) ? (
                    <TargetAction
                      primary
                      label={opensDedicatedExecution ? "결과 입력" : "완료"}
                      disabled={
                        actionLoading ||
                        (opensDedicatedExecution && !onExecuteTarget)
                      }
                      onClick={() => {
                        if (opensDedicatedExecution) {
                          onExecuteTarget?.(target);
                        } else {
                          onRequestTargetCompletion(target.id!);
                        }
                      }}
                    />
                  ) : null}
                  {target.id != null &&
                  target.availableActions.includes("SKIP") ? (
                    <TargetAction
                      label={
                        structureChange &&
                        target.executionStatus === "PARTIALLY_COMPLETED"
                          ? "잔여 제외"
                          : "건너뛰기"
                      }
                      disabled={actionLoading}
                      onClick={() => onTargetAction(target.id!, "skip")}
                    />
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyText>이 작업에 포함된 대상이 없습니다.</EmptyText>
      )}
    </div>
  );
}

function TargetStatusBadge({
  status,
}: {
  status: WorkOperation["targets"][number]["executionStatus"];
}) {
  return (
    <StatusBadge tone={targetStatusTone(status)}>
      {targetStatusLabel(status)}
    </StatusBadge>
  );
}

function TargetAction({
  label,
  disabled,
  primary = false,
  onClick,
}: {
  label: string;
  disabled: boolean;
  primary?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className={`rounded-sm border px-2 py-1 text-xs disabled:opacity-45 max-lg:h-10 max-lg:flex-1 max-lg:text-sm max-lg:font-semibold lg:h-8 lg:px-3 lg:py-0 lg:text-sm ${
        primary
          ? "border-primary bg-primary text-white"
          : "border-input bg-white text-foreground-subtle hover:bg-panel"
      }`}
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      {label}
    </button>
  );
}

function targetKey(target: WorkOperation["targets"][number]) {
  return (
    target.id ??
    `${target.targetReferenceType}-${target.orchidGroupId ?? target.inboundRecordId}`
  );
}

function targetTitle(target: WorkOperation["targets"][number]) {
  if (target.targetReferenceType === "INBOUND_RECORD") {
    return `${target.varietyName} · 입고 #${target.inboundRecordId}`;
  }
  return `${target.varietyName} · 난 묶음 #${target.orchidGroupId}`;
}

function targetLocation(target: WorkOperation["targets"][number]) {
  if (target.targetReferenceType === "INBOUND_RECORD") {
    return target.locationSnapshot.tempLocation ?? "임시 위치 미지정";
  }
  return `${target.locationSnapshot.houseNumber}동 ${target.locationSnapshot.physicalBedNumber}다이 ${target.locationSnapshot.bedZoneName}`;
}
