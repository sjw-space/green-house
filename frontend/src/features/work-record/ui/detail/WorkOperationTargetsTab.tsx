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
        <p className="mt-1 text-sm text-foreground-subtle">
          전체 작업 완료 · {formatDateTime(operation.actualEndAt)}
        </p>
      );
    }
    return <EmptyText>아직 기록된 실행 또는 완료 내역이 없습니다.</EmptyText>;
  }

  return (
    <ol className="mt-1">
      {completedTargets.map((target) => (
        <li
          className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle py-2"
          key={targetKey(target)}
        >
          <div>
            <p className="text-sm font-semibold text-foreground max-lg:text-base">
              {targetTitle(target)}
            </p>
            <p className="text-meta text-muted-foreground">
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
      <dl className="mt-2 grid grid-cols-2 gap-3">
        <div>
          <dt className="text-meta text-muted-foreground">선택 방식</dt>
          <dd className="text-sm text-foreground max-lg:text-[0.9375rem]">
            {workOperationScopeLabel(operation)}
          </dd>
        </div>
        <div>
          <dt className="text-meta text-muted-foreground">포함 대상</dt>
          <dd className="text-sm text-foreground max-lg:text-[0.9375rem]">
            {operation.targets.length}건
          </dd>
        </div>
      </dl>

      <div className="mt-3 flex items-center gap-1 border-t border-border-subtle pt-3">
        <SectionTitle>포함된 난 묶음</SectionTitle>
        <span className="text-sm text-foreground-subtle">
          {operation.targets.length}건
        </span>
      </div>
      {operation.targets.length > 0 ? (
        <div className="mt-1">
          {operation.targets.map((target) => {
            const opensDedicatedExecution =
              target.availableActions.includes("EXECUTE") &&
              !structureChange &&
              !potting;
            const canComplete = target.availableActions.includes("COMPLETE");
            return (
              <div
                className="flex flex-wrap items-center gap-1.5 border-b border-border-subtle py-2 max-lg:gap-2 max-lg:py-2.5"
                key={targetKey(target)}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground max-lg:line-clamp-2 max-lg:text-base max-lg:whitespace-normal">
                    {targetTitle(target)}
                  </p>
                  <p className="text-meta text-muted-foreground max-lg:text-sm">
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
      className={`h-8 rounded-sm border px-3 text-sm disabled:opacity-45 max-lg:h-11 max-lg:flex-1 max-lg:text-[0.9375rem] ${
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
