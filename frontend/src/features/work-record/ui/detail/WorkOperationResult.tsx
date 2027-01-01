import { useState } from "react";
import type { WorkOperation } from "@/entities/farm/types";
import { useMobileLayout } from "@/shared/lib/useMobileLayout";
import {
  DetailActionButton,
  DetailCard,
  DetailHeader,
} from "@/shared/ui/DetailCard";
import { useEditBack } from "@/shared/ui/useEditBack";
import { getWorkExecutionKind } from "../../model/work-types/workTypeDefinition";
import { WorkCompletionDateDialog } from "./WorkCompletionDateDialog";
import { WorkOperationDetails } from "./WorkOperationDetails";
import { WorkOperationEndRemainingDialog } from "./WorkOperationEndRemainingDialog";
import { WorkOperationVoidDialog } from "./WorkOperationVoidDialog";
import { operationStatusLabel } from "../common/workOperationLabels";
import { WorkStatusBadge } from "../common/WorkStatusBadge";
import { plannedPeriod } from "../../lib/workOperationDisplay";
import { WorkOperationHeadSummary } from "./WorkOperationHeadSummary";

export function OperationResult({
  detailInitialTab,
  detailSelectionKey,
  operation,
  loading,
  onComplete,
  onOperationAction,
  onTargetAction,
  onUpdateTitle,
  onExecuteTarget,
  onSelectOperation,
  onSelectRelated,
  onVoidSaved,
}: {
  detailInitialTab: "overview" | "graph";
  detailSelectionKey: number;
  operation: WorkOperation;
  loading: boolean;
  onComplete: (completedDate: string) => void;
  onOperationAction: (
    action: "start" | "pause" | "resume" | "end-remaining",
  ) => void;
  onTargetAction: (
    targetId: number,
    action: "start" | "complete" | "skip",
    completedDate?: string,
  ) => void;
  onUpdateTitle: (title: string) => Promise<WorkOperation>;
  onExecuteTarget?: (target: WorkOperation["targets"][number]) => void;
  onSelectOperation: (id: number) => void;
  onSelectRelated: (id: number) => void;
  onVoidSaved: (operation: WorkOperation) => void;
}) {
  const mobile = useMobileLayout() === true;
  const [completionTargetId, setCompletionTargetId] = useState<
    number | "operation" | null
  >(null);
  const [voidDialogOpen, setVoidDialogOpen] = useState(false);
  const [endRemainingDialogOpen, setEndRemainingDialogOpen] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(operation.title);
  useEditBack({
    editing: editingTitle,
    changed: titleDraft.trim() !== operation.title,
    onDiscard: () => {
      setTitleDraft(operation.title);
      setEditingTitle(false);
    },
  });
  const completed = operation.status === "COMPLETED";
  const canceled = operation.status === "CANCELED";
  const stopped = operation.status === "STOPPED";
  const voided = operation.status === "VOIDED";
  const terminal = completed || stopped || canceled || voided;
  const executionKind = getWorkExecutionKind(operation.workTypeWorkflow);
  const structureChange =
    executionKind === "STRUCTURE_CHANGE" || executionKind === "MOVEMENT";
  const potting = executionKind === "POTTING";
  const firstExecutableTarget = operation.targets.find((target) =>
    target.availableActions.includes("EXECUTE"),
  );

  const can = (action: WorkOperation["availableActions"][number]) =>
    operation.availableActions.includes(action);
  const executeLabel = structureChange
    ? `${operation.workType} 회차 등록`
    : potting
      ? "포트 작업 결과 입력"
      : null;
  const button = (
    label: string,
    onClick: () => void,
    tone: "default" | "primary" | "danger" = "default",
  ) => (
    <DetailActionButton
      key={label}
      disabled={loading}
      tone={tone}
      onClick={onClick}
    >
      {label}
    </DetailActionButton>
  );
  const steps = [
    executeLabel && firstExecutableTarget && onExecuteTarget
      ? {
          label: executeLabel,
          onClick: () => onExecuteTarget(firstExecutableTarget),
        }
      : null,
    can("COMPLETE")
      ? {
          label: "전체 완료",
          onClick: () => setCompletionTargetId("operation"),
        }
      : null,
    can("RESUME")
      ? { label: "작업 재개", onClick: () => onOperationAction("resume") }
      : null,
    can("START")
      ? { label: "작업 시작", onClick: () => onOperationAction("start") }
      : null,
  ].filter((step) => step !== null);
  const [next, ...rest] = terminal ? [] : steps;
  const nextStep = next ? button(next.label, next.onClick, "primary") : null;
  const otherSteps = (
    <>
      {!terminal && can("PAUSE")
        ? button("일시중지", () => onOperationAction("pause"))
        : null}
      {!terminal && can("END_REMAINING")
        ? button("남은 작업 종료", () => setEndRemainingDialogOpen(true))
        : null}
      {rest.map((step) => button(step.label, step.onClick))}
      {can("CANCEL")
        ? button("작업 취소", () => setVoidDialogOpen(true), "danger")
        : null}
    </>
  );
  const titleView = editingTitle ? (
    <form
      className="relative max-w-lg lg:w-96 lg:max-w-full"
      onSubmit={async (event) => {
        event.preventDefault();
        const title = titleDraft.trim();
        if (!title || title === operation.title) {
          setTitleDraft(operation.title);
          setEditingTitle(false);
          return;
        }
        try {
          await onUpdateTitle(title);
          setEditingTitle(false);
        } catch {
          // The page-level action error remains visible while editing continues.
        }
      }}
    >
      <input
        aria-label="작업명"
        autoFocus
        className="h-9 w-full rounded-md border border-primary bg-white pr-24 pl-3 text-sm font-bold text-foreground ring-2 ring-primary/15 outline-none lg:block lg:h-8 lg:ring-0"
        maxLength={150}
        value={titleDraft}
        onChange={(event) => setTitleDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            setTitleDraft(operation.title);
            setEditingTitle(false);
          }
        }}
      />
      <div className="absolute top-1/2 right-1 flex -translate-y-1/2 items-center">
        <button
          className="rounded px-2 py-1 text-xs font-bold text-muted-foreground hover:bg-neutral-soft"
          type="button"
          onClick={() => {
            setTitleDraft(operation.title);
            setEditingTitle(false);
          }}
        >
          취소
        </button>
        <button
          className="rounded px-2 py-1 text-xs font-bold text-primary-strong hover:bg-secondary disabled:text-muted-foreground"
          disabled={loading || !titleDraft.trim()}
          type="submit"
        >
          확인
        </button>
      </div>
    </form>
  ) : (
    <button
      aria-label={`작업명 수정: ${operation.title}`}
      className="max-w-full cursor-text rounded text-left font-bold text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-default disabled:opacity-60 lg:block lg:truncate lg:focus-visible:-outline-offset-2"
      disabled={loading}
      type="button"
      onClick={() => {
        setTitleDraft(operation.title);
        setEditingTitle(true);
      }}
    >
      {operation.title}
    </button>
  );

  return (
    <DetailCard className="p-3 lg:flex lg:flex-col lg:p-0">
      {mobile ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Phones: the action buttons go below the title instead of squeezing it. */}
          <div
            className={`min-w-0 flex-1 ${terminal ? "" : "max-lg:basis-full"}`}
          >
            {titleView}
            <PhoneDates operation={operation} terminal={terminal} />
          </div>
          {terminal ? (
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-3 py-1.5 text-sm font-semibold ${
                  completed
                    ? "bg-success-soft text-accent-foreground"
                    : "bg-neutral-soft text-muted-foreground"
                }`}
              >
                {stopped
                  ? "종료됨"
                  : voided
                    ? "취소됨"
                    : completed
                      ? "완료됨"
                      : "취소됨"}
              </span>
              {operation.availableActions.includes("CANCEL") ? (
                <StatusAction
                  label="작업 취소"
                  danger
                  disabled={loading}
                  onClick={() => setVoidDialogOpen(true)}
                />
              ) : null}
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {operation.availableActions.includes("START") ? (
                <StatusAction
                  label="작업 시작"
                  disabled={loading}
                  onClick={() => onOperationAction("start")}
                />
              ) : null}
              {operation.availableActions.includes("PAUSE") ? (
                <StatusAction
                  label="일시중지"
                  disabled={loading}
                  onClick={() => onOperationAction("pause")}
                />
              ) : null}
              {operation.availableActions.includes("RESUME") ? (
                <StatusAction
                  label="작업 재개"
                  disabled={loading}
                  onClick={() => onOperationAction("resume")}
                />
              ) : null}
              {structureChange && firstExecutableTarget ? (
                <StatusAction
                  label={`${operation.workType} 회차 등록`}
                  primary
                  disabled={loading || !onExecuteTarget}
                  onClick={() => onExecuteTarget?.(firstExecutableTarget)}
                />
              ) : null}
              {potting && firstExecutableTarget ? (
                <StatusAction
                  label="포트 작업 결과 입력"
                  primary
                  disabled={loading || !onExecuteTarget}
                  onClick={() => onExecuteTarget?.(firstExecutableTarget)}
                />
              ) : null}
              {operation.availableActions.includes("COMPLETE") ? (
                <StatusAction
                  label="전체 완료"
                  primary
                  disabled={loading}
                  onClick={() => setCompletionTargetId("operation")}
                />
              ) : null}
              {operation.availableActions.includes("END_REMAINING") ? (
                <StatusAction
                  label="남은 작업 종료"
                  disabled={loading}
                  onClick={() => setEndRemainingDialogOpen(true)}
                />
              ) : null}
              {operation.availableActions.includes("CANCEL") ? (
                <StatusAction
                  label="작업 취소"
                  danger
                  disabled={loading}
                  onClick={() => setVoidDialogOpen(true)}
                />
              ) : null}
            </div>
          )}
        </div>
      ) : (
        <DetailHeader
          meta={[
            `작업 #${operation.id}`,
            operation.workType,
            plannedPeriod(operation),
          ]}
          title={titleView}
          status={
            editingTitle ? null : <WorkStatusBadge status={operation.status} />
          }
          summary={<WorkOperationHeadSummary operation={operation} />}
          primaryAction={editingTitle ? null : nextStep}
          actions={editingTitle ? null : otherSteps}
        />
      )}

      {voided || (canceled && operation.voidReason) ? (
        <div
          data-detail-head
          className="mt-4 rounded-md border border-border bg-muted p-3 text-sm text-foreground-subtle lg:mt-0 lg:rounded-none lg:border-0 lg:px-(--pane-x) lg:py-2"
        >
          <p className="font-semibold">
            이 작업은 취소되었으며 작업으로 인한 변경은 모두 복구되었습니다.
          </p>
          <p className="mt-1 lg:mt-0">
            {operation.voidedAt ? `${operation.voidedAt.slice(0, 10)} · ` : ""}
            사유: {operation.voidReason ?? " 없음"}
          </p>
        </div>
      ) : null}

      <WorkOperationDetails
        key={`${operation.id}-${detailSelectionKey}`}
        actionLoading={loading}
        initialTab={detailInitialTab}
        operation={operation}
        onExecuteTarget={onExecuteTarget}
        onRequestTargetCompletion={setCompletionTargetId}
        onSelectOperation={onSelectOperation}
        onSelectRelated={onSelectRelated}
        onTargetAction={(targetId, action) => onTargetAction(targetId, action)}
      />
      {completionTargetId != null ? (
        <WorkCompletionDateDialog
          title={
            completionTargetId === "operation" ? "작업 완료" : "작업 실행 완료"
          }
          description="실제로 작업을 완료한 날짜를 확인해주세요."
          onClose={() => setCompletionTargetId(null)}
          onConfirm={(completedDate) => {
            if (completionTargetId === "operation") {
              onComplete(completedDate);
            } else {
              onTargetAction(completionTargetId, "complete", completedDate);
            }
          }}
        />
      ) : null}
      {voidDialogOpen ? (
        <WorkOperationVoidDialog
          operation={operation}
          onClose={() => setVoidDialogOpen(false)}
          onSaved={onVoidSaved}
        />
      ) : null}
      {endRemainingDialogOpen ? (
        <WorkOperationEndRemainingDialog
          loading={loading}
          operation={operation}
          onClose={() => setEndRemainingDialogOpen(false)}
          onConfirm={() => {
            onOperationAction("end-remaining");
            setEndRemainingDialogOpen(false);
          }}
        />
      ) : null}
    </DetailCard>
  );
}

/** Phones: each date once and unbroken; a finished operation shows its status as a badge below. */
function PhoneDates({
  operation,
  terminal,
}: {
  operation: WorkOperation;
  terminal: boolean;
}) {
  const start = operation.plannedStartDate;
  const end = operation.plannedEndDate ?? start;
  const ended = operation.actualEndAt?.slice(0, 10);
  return (
    <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground lg:hidden">
      {terminal ? null : (
        <span className="rounded-full bg-border-subtle px-2 py-0.5 text-xs font-semibold text-foreground-subtle">
          {operationStatusLabel(operation.status)}
        </span>
      )}
      <span>
        <span className="whitespace-nowrap">{start}</span>
        {end !== start ? (
          <>
            {" "}
            <span className="whitespace-nowrap">~ {end}</span>
          </>
        ) : null}
      </span>
      {ended && ended !== end ? (
        <span className="whitespace-nowrap">
          {operation.status === "COMPLETED" ? "완료" : "종료"} {ended}
        </span>
      ) : null}
    </p>
  );
}

function StatusAction({
  label,
  disabled,
  primary = false,
  danger = false,
  small = false,
  onClick,
}: {
  label: string;
  disabled: boolean;
  primary?: boolean;
  danger?: boolean;
  small?: boolean;
  onClick: () => void;
}) {
  const color = primary
    ? "border-primary bg-primary text-white"
    : danger
      ? "border-destructive-border bg-white text-destructive"
      : "border-input bg-white text-foreground-subtle";

  return (
    <button
      className={`rounded-md border font-semibold disabled:opacity-45 max-lg:min-h-10 ${color} ${
        small ? "px-2 py-1 text-xs" : "px-3 py-2 text-sm"
      }`}
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      {label}
    </button>
  );
}
