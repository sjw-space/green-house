import { useState } from "react";
import type { WorkOperation } from "@/entities/farm/types";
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
  const flowSteps = [
    !terminal && can("PAUSE")
      ? button("일시중지", () => onOperationAction("pause"))
      : null,
    !terminal && can("END_REMAINING")
      ? button("남은 작업 종료", () => setEndRemainingDialogOpen(true))
      : null,
  ].filter((step) => step !== null);
  const otherSteps = (
    <>
      {flowSteps}
      {rest.map((step) => button(step.label, step.onClick))}
      {can("CANCEL")
        ? button("작업 취소", () => setVoidDialogOpen(true), "danger")
        : null}
    </>
  );
  const titleView = editingTitle ? (
    <form
      className="relative w-full max-w-lg lg:w-96 lg:max-w-full"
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
        className="block h-8 w-full rounded-sm border border-primary bg-white pr-24 pl-3 text-sm font-semibold text-foreground outline-none max-lg:h-11"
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
          className="rounded px-2 py-1 text-sm font-semibold text-muted-foreground hover:bg-neutral-soft max-lg:h-9"
          type="button"
          onClick={() => {
            setTitleDraft(operation.title);
            setEditingTitle(false);
          }}
        >
          취소
        </button>
        <button
          className="rounded px-2 py-1 text-sm font-semibold text-primary-strong hover:bg-secondary disabled:text-muted-foreground max-lg:h-9"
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
      className="max-w-full cursor-text rounded text-left text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-default disabled:opacity-60 lg:block lg:truncate lg:focus-visible:-outline-offset-2"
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
    <DetailCard className="flex flex-col">
      <DetailHeader
        meta={[
          `작업 #${operation.id}`,
          operation.workType,
          plannedPeriod(operation),
        ]}
        title={titleView}
        // The next step and the others are all within reach; only taking the work back is not.
        phoneBar={
          terminal || editingTitle || (!next && flowSteps.length === 0)
            ? undefined
            : flowSteps.length + rest.length
        }
        status={
          editingTitle ? null : <WorkStatusBadge status={operation.status} />
        }
        summary={<WorkOperationHeadSummary operation={operation} />}
        primaryAction={editingTitle ? null : nextStep}
        actions={editingTitle ? null : otherSteps}
      />

      {voided || (canceled && operation.voidReason) ? (
        <div
          data-detail-head
          className="bg-muted px-(--pane-x) py-2 text-sm text-foreground-subtle"
        >
          <p className="font-semibold">
            이 작업은 취소되었으며 작업으로 인한 변경은 모두 복구되었습니다.
          </p>
          <p>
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
