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
import {
  operationTotals,
  progressCounts,
} from "../../lib/workOperationDisplay";
import { operationStatusLabel } from "../common/workOperationLabels";
import { useAppEnvironment } from "@/shared/runtime/RuntimeContext";
import { WorkOperationFlowGraph } from "./WorkOperationFlowGraph";
import {
  ExecutionContent,
  formatDateTime,
  hasDisplayResult,
  resultTypeLabel,
} from "./WorkOperationExecutionContent";
import {
  EmptyText,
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
  const mobile = useMobileLayout() === true;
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
    <section className="mt-4 overflow-hidden rounded-md border border-border bg-background lg:mt-0 lg:rounded-none lg:border-0 lg:bg-white">
      <div
        aria-label="작업 상세 정보"
        className="flex border-b border-border bg-white px-2 lg:mx-(--pane-x) lg:gap-1 lg:border-input lg:px-0 lg:pt-2"
        role="tablist"
      >
        {visibleTabs.map((tab) => (
          <button
            aria-controls={`work-detail-${operation.id}-${tab.id}`}
            aria-selected={activeTab === tab.id}
            className={
              mobile
                ? `border-b-2 px-3 py-3 text-sm font-bold whitespace-nowrap transition-colors ${
                    activeTab === tab.id
                      ? "border-primary text-primary-strong"
                      : "border-transparent text-neutral hover:text-foreground-subtle"
                  }`
                : folderTabClass(activeTab === tab.id)
            }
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
        className="p-4 lg:px-(--pane-x) lg:py-3"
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
  const totals = operationTotals(operation);
  const sameDay = operation.plannedEndDate === operation.plannedStartDate;
  const period =
    operation.plannedEndDate && !(mobile && sameDay)
      ? `${operation.plannedStartDate} ~ ${operation.plannedEndDate}`
      : operation.plannedStartDate;
  const commonItems = [
    { key: "workType", label: "작업 유형", value: operation.workType },
    {
      key: "status",
      label: "상태",
      value: operationStatusLabel(operation.status),
    },
    { key: "period", label: "계획 기간", value: period },
    ...(operation.actualStartAt
      ? [
          {
            key: "actualStartAt",
            label: "실제 시작",
            value: formatDateTime(operation.actualStartAt),
          },
        ]
      : []),
    ...(operation.actualEndAt
      ? [
          {
            key: "actualEndAt",
            label: "실제 완료",
            value: formatDateTime(operation.actualEndAt),
          },
        ]
      : []),
    ...(operation.worker
      ? [{ key: "worker", label: "작업자", value: operation.worker }]
      : []),
    ...(operation.memo
      ? [{ key: "memo", label: "메모", value: operation.memo }]
      : []),
  ];

  if (!mobile) return <WideOverview operation={operation} details={details} />;

  return (
    <div className="space-y-5">
      <div>
        <SectionTitle>작업 정보</SectionTitle>
        <DetailList items={commonItems} />
      </div>

      <div className="border-t border-border pt-4">
        <SectionTitle>작업별 정보</SectionTitle>
        {details.length > 0 ? (
          <DetailList items={details} />
        ) : (
          <EmptyText>추가로 입력된 작업 정보가 없습니다.</EmptyText>
        )}
      </div>

      <div className="border-t border-border pt-4">
        <SectionTitle>대상 및 진행 요약</SectionTitle>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <SummaryValue label="난 묶음" value={`${totals.orchidGroups}개`} />
          <SummaryValue label="입고 대상" value={`${totals.inbounds}건`} />
          <SummaryValue label="계획 수량" value={`${totals.quantity}분`} />
          <SummaryValue
            label="진행률"
            value={`${operation.progress.progressPercent}%`}
          />
        </div>
        <ProgressSummary operation={operation} />
      </div>
      {mobile ? (
        <PhoneRelatedWork operation={operation} onSelect={onSelectRelated} />
      ) : null}
    </div>
  );
}

/** The title block above already shows the type, state, period, figures and memo. */
function WideOverview({
  operation,
  details,
}: {
  operation: WorkOperation;
  details: Array<{ key: string; label: string; value: string }>;
}) {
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
          <p key={event.id} className="mt-2 text-xs text-warning lg:text-meta">
            작업일 {event.beforeWorkDate} → {event.afterWorkDate} ·{" "}
            {event.reason}
            {event.worker ? ` · ${event.worker}` : ""} ·{" "}
            {formatDateTime(event.createdAt ?? "")}
            {event.memo ? ` · ${event.memo}` : ""}
          </p>
        ))}
        {executions.length > 0 ? (
          <ol className="mt-3 space-y-2 lg:mt-1 lg:space-y-0 lg:divide-y lg:divide-border-subtle">
            {executions.map((execution, index) => (
              <li
                className="rounded-md border border-border bg-white p-3 lg:rounded-none lg:border-x-0 lg:px-0 lg:first:border-t-0 lg:last:border-b-0"
                key={execution.id}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-sm font-bold text-foreground-subtle lg:font-semibold">
                    {index + 1}회차 · {resultTypeLabel(execution.resultType)}
                  </p>
                  <p className="text-xs text-muted-foreground lg:text-meta">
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

function DetailList({
  items,
}: {
  items: Array<{ key: string; label: string; value: string }>;
}) {
  return (
    <dl className="mt-3 grid gap-x-5 gap-y-3 sm:grid-cols-2">
      {items.map((item) => (
        <div className="min-w-0" key={item.key}>
          <dt className="text-xs font-semibold text-muted-foreground">
            {item.label}
          </dt>
          <dd className="mt-1 text-sm font-semibold break-words whitespace-pre-wrap text-foreground">
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function SummaryValue({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-white p-3 ring-1 ring-border">
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-bold text-foreground">{value}</p>
    </div>
  );
}

function ProgressSummary({ operation }: { operation: WorkOperation }) {
  return (
    <div className="mt-3 rounded-md bg-neutral-soft p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-foreground-subtle">
        <span>{progressCounts(operation.progress)}</span>
        <span>{operation.progress.progressPercent}%</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-border">
        <div
          className="h-full rounded-full bg-primary transition-all"
          style={{ width: `${operation.progress.progressPercent}%` }}
        />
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
