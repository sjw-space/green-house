import { groupResultCorrections } from "../../lib/workResultCorrections";
import { workOperationDetailFields } from "../../lib/workOperationDetailFields";
import { useState } from "react";
import { useMobileLayout } from "@/shared/lib/useMobileLayout";
import { PhoneRelatedWork } from "../mobile/PhoneRelatedWork";
import { useQuery } from "@tanstack/react-query";
import type { WorkOperation } from "@/entities/farm/types";
import {
  getWorkRecordFieldLabel,
  isVisibleWorkRecordField,
} from "@/entities/farm/workTypes";
import { workOperationDetailsQueryOptions } from "../../model/workRecordQueryOptions";
import type { WorkOperationDetail } from "../../model/types";
import { DetailField, DetailFields } from "@/shared/ui/DetailCard";
import { folderTabClass } from "@/shared/ui/FilterTabs";
import { useAppEnvironment } from "@/shared/runtime/RuntimeContext";
import { WorkOperationFlowGraph } from "./WorkOperationFlowGraph";
import {
  ExecutionContent,
  formatDateTime,
  hasDisplayResult,
  resultTypeLabel,
} from "./WorkOperationExecutionContent";
import {
  ErrorMessage,
  LoadingMessage,
  SectionTitle,
} from "./WorkOperationDetailText";
import { TargetCompletionHistory, TargetsTab } from "./WorkOperationTargetsTab";

type DetailTab = "overview" | "execution" | "targets" | "graph";

const TABS: Array<{ id: DetailTab; label: string; developmentOnly?: boolean }> =
  [
    { id: "overview", label: "개요" },
    { id: "execution", label: "실행" },
    { id: "targets", label: "대상" },
    { id: "graph", label: "관계 그래프", developmentOnly: true },
  ];

export function WorkOperationDetails({
  operation,
  actionLoading,
  initialTab,
  onTargetAction,
  onExecuteTarget,
  onRequestTargetCompletion,
  onSelectOperation,
  onSelectRelated,
}: {
  operation: WorkOperation;
  actionLoading: boolean;
  initialTab: "overview" | "graph";
  onTargetAction: (
    targetId: number,
    action: "start" | "complete" | "skip",
  ) => void;
  onExecuteTarget?: (target: WorkOperation["targets"][number]) => void;
  onRequestTargetCompletion: (targetId: number) => void;
  onSelectOperation: (id: number) => void;
  onSelectRelated: (id: number) => void;
}) {
  const appEnvironment = useAppEnvironment();
  const graphEnabled = appEnvironment === "dev";
  const visibleTabs = TABS.filter(
    (tab) => !tab.developmentOnly || graphEnabled,
  );
  const [activeTab, setActiveTab] = useState<DetailTab>(() =>
    initialTab === "graph" && !graphEnabled ? "overview" : initialTab,
  );
  const detailQuery = useQuery({
    ...workOperationDetailsQueryOptions(operation.id),
    enabled: activeTab === "execution",
  });
  const detail = detailQuery.data ?? null;
  const detailError =
    detailQuery.error instanceof Error
      ? detailQuery.error.message
      : detailQuery.error
        ? "완료 상세를 불러오지 못했습니다."
        : null;
  const details = workOperationDetailFields(
    operation.details,
    (key, defaultLabel) => detailLabel(operation, key, defaultLabel),
  );

  return (
    <section className="bg-white">
      <div
        aria-label="작업 상세 정보"
        className="flex gap-1 border-b border-input pt-2 max-lg:px-3 lg:mx-(--pane-x)"
        role="tablist"
      >
        {visibleTabs.map((tab) => (
          <button
            aria-controls={`work-detail-${operation.id}-${tab.id}`}
            aria-selected={activeTab === tab.id}
            className={folderTabClass(activeTab === tab.id)}
            id={`work-detail-tab-${operation.id}-${tab.id}`}
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            role="tab"
            type="button"
          >
            {tab.label}
            {tab.id === "targets" ? ` ${operation.targets.length}` : ""}
          </button>
        ))}
      </div>

      <div
        aria-labelledby={`work-detail-tab-${operation.id}-${activeTab}`}
        className="px-(--pane-x) py-3"
        id={`work-detail-${operation.id}-${activeTab}`}
        role="tabpanel"
      >
        {activeTab === "overview" ? (
          <OverviewTab
            details={details}
            operation={operation}
            onSelectRelated={onSelectRelated}
          />
        ) : null}
        {activeTab === "execution" ? (
          <ExecutionTab
            actionLoading={actionLoading}
            detail={detail}
            error={detailError}
            loading={detailQuery.isPending}
            operation={operation}
          />
        ) : null}
        {activeTab === "targets" ? (
          <TargetsTab
            actionLoading={actionLoading}
            operation={operation}
            onExecuteTarget={onExecuteTarget}
            onRequestTargetCompletion={onRequestTargetCompletion}
            onTargetAction={onTargetAction}
          />
        ) : null}
        {activeTab === "graph" && graphEnabled ? (
          <WorkOperationFlowGraph
            workOperationId={operation.id}
            onSelectOperation={onSelectOperation}
          />
        ) : null}
      </div>
    </section>
  );
}

/** The title block above already shows the type, state, period, figures and memo. */
function OverviewTab({
  operation,
  details,
  onSelectRelated,
}: {
  operation: WorkOperation;
  details: Array<{ key: string; label: string; value: string }>;
  onSelectRelated: (id: number) => void;
}) {
  // Wider screens list related work below the work list.
  const mobile = useMobileLayout() === true;
  const { actualStartAt, actualEndAt, worker } = operation;
  return (
    <>
      {actualStartAt || actualEndAt || worker ? (
        <DetailFields
          inset={false}
          className="mb-3 border-b border-border-subtle pb-3"
        >
          <DetailField
            label="실제 시작"
            value={actualStartAt && formatDateTime(actualStartAt)}
          />
          <DetailField
            label="실제 완료"
            value={actualEndAt && formatDateTime(actualEndAt)}
          />
          <DetailField label="작업자" value={worker} />
        </DetailFields>
      ) : null}
      {details.length > 0 ? (
        <>
          <SectionTitle>작업별 정보</SectionTitle>
          <DetailFields inset={false} className="mt-2">
            {details.map((item) => (
              <DetailField
                key={item.key}
                label={item.label}
                value={item.value}
              />
            ))}
          </DetailFields>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          추가로 입력된 작업 정보가 없습니다.
        </p>
      )}
      {mobile ? (
        <PhoneRelatedWork operation={operation} onSelect={onSelectRelated} />
      ) : null}
    </>
  );
}

function ExecutionTab({
  actionLoading,
  operation,
  detail,
  loading,
  error,
}: {
  actionLoading: boolean;
  operation: WorkOperation;
  detail: WorkOperationDetail | null;
  loading: boolean;
  error: string | null;
}) {
  const executions = detail?.executions.filter(hasDisplayResult) ?? [];
  const resultCorrections = groupResultCorrections(detail?.corrections ?? []);
  const dateCorrections = (detail?.corrections ?? []).filter(
    (event) =>
      event.beforeWorkDate &&
      event.afterWorkDate &&
      event.beforeWorkDate !== event.afterWorkDate,
  );

  if (loading) return <LoadingMessage />;
  if (error) return <ErrorMessage>{error}</ErrorMessage>;

  return (
    <div className="space-y-5">
      <div>
        <SectionTitle>
          {executions.length > 0 ? "실행 회차" : "완료 기록"}
        </SectionTitle>
        {dateCorrections.map((event) => (
          <p key={event.id} className="mt-2 text-meta text-warning">
            작업일 {event.beforeWorkDate} → {event.afterWorkDate} ·{" "}
            {event.reason}
            {event.worker ? ` · ${event.worker}` : ""} ·{" "}
            {formatDateTime(event.createdAt ?? "")}
            {event.memo ? ` · ${event.memo}` : ""}
          </p>
        ))}
        {executions.length > 0 ? (
          <ol className="mt-1 divide-y divide-border-subtle">
            {executions.map((execution, index) => (
              <li className="py-3" key={execution.id}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-sm font-semibold text-foreground-subtle max-lg:text-[0.9375rem]">
                    {index + 1}회차 · {resultTypeLabel(execution.resultType)}
                  </p>
                  <p className="text-meta text-muted-foreground">
                    {formatDateTime(execution.appliedAt)}
                    {execution.worker ? ` · ${execution.worker}` : ""}
                  </p>
                </div>
                <ExecutionContent
                  operation={operation}
                  actionLoading={actionLoading}
                  execution={execution}
                  resultCorrections={resultCorrections}
                  quantityCorrections={(detail?.corrections ?? []).flatMap(
                    (event) =>
                      (event.quantityBalances ?? [])
                        .filter(
                          (change) =>
                            change.after?.executionId === execution.id,
                        )
                        .map((change) => ({ event, change })),
                  )}
                />
              </li>
            ))}
          </ol>
        ) : (
          <TargetCompletionHistory operation={operation} />
        )}
      </div>
    </div>
  );
}

function detailLabel(
  operation: WorkOperation,
  key: string,
  defaultLabel: string,
) {
  if (
    key === "materialName" &&
    isVisibleWorkRecordField(operation.workTypeTemplate, "materialName")
  ) {
    return getWorkRecordFieldLabel(operation.workTypeTemplate, "materialName");
  }
  if (
    key === "dilutionRatio" &&
    isVisibleWorkRecordField(operation.workTypeTemplate, "dilutionRatio")
  ) {
    return getWorkRecordFieldLabel(operation.workTypeTemplate, "dilutionRatio");
  }
  if (
    key === "quantity" &&
    isVisibleWorkRecordField(operation.workTypeTemplate, "quantity")
  ) {
    return getWorkRecordFieldLabel(operation.workTypeTemplate, "quantity");
  }
  return defaultLabel;
}
