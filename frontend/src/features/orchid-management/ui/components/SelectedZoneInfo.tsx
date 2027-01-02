"use client";

import { useState, type ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/shared/ui/primitives/dialog";
import type {
  BedZone,
  House,
  OrchidGroup,
  OrchidGroupWorkHistory,
  PhysicalBed,
} from "@/entities/farm/types";
import { ORCHID_STATUS_TEXT_COLORS } from "@/entities/farm/orchidBlock";
import { OrchidStatusCounts } from "@/entities/farm/ui/OrchidStatusCounts";
import { cn } from "@/shared/lib/cn";
import { formatShortDate } from "@/shared/lib/dateFormat";
import { Button } from "@/shared/ui/primitives/button";
import { findBedZone } from "../../lib/orchidManagementUtils";
import type { SelectionPath } from "../../lib/selectionPath";
import type {
  OrchidGroupLineage,
  OrchidGroupLineageItem,
  OrchidGroupLineageNode,
  OrchidGroupLineageRelationType,
  OrchidGroupLineageTransformation,
  OrchidSelection,
  WorkHistoryPage,
  WorkRecordSummary,
} from "../../model/types";

export default function SelectedZoneInfo({
  house,
  selectedBedZone,
  selectedOrchidGroup,
  selectedPhysicalBed,
  selection,
  selectionPath,
  workRecordSummary,
  workRecordSummaryLoading,
  orchidGroupHistory,
  orchidGroupHistoryLoading,
  orchidGroupHistoryPage,
  orchidGroupHistoryPageLoading,
  orchidGroupLineage,
  orchidGroupLineageLoading,
  onOpenCorrection,
  onOrchidGroupHistoryPageChange,
  onSelect,
}: {
  house: House;
  selectedBedZone: BedZone | null;
  selectedOrchidGroup: OrchidGroup | null;
  selectedPhysicalBed: PhysicalBed | null;
  selection: OrchidSelection | null;
  selectionPath: SelectionPath | null;
  workRecordSummary: WorkRecordSummary;
  workRecordSummaryLoading: boolean;
  orchidGroupHistory: OrchidGroupWorkHistory[];
  orchidGroupHistoryLoading: boolean;
  orchidGroupHistoryPage: WorkHistoryPage | null;
  orchidGroupHistoryPageLoading: boolean;
  orchidGroupLineage: OrchidGroupLineage | null;
  orchidGroupLineageLoading: boolean;
  onOpenCorrection: (workOperationId: number) => void;
  onOrchidGroupHistoryPageChange: (page: number) => void;
  /** A unit of the path was picked. */
  onSelect: (selection: OrchidSelection) => void;
}) {
  const zone = selectedOrchidGroup
    ? (findBedZone(house, selectedOrchidGroup.bedZoneId)?.zone ?? null)
    : selectedBedZone;
  const selectedHouse = selection?.type === "HOUSE";
  const physicalBed = zone
    ? (house.physicalBeds.find((bed) => bed.id === zone.physicalBedId) ?? null)
    : selectedPhysicalBed;
  const targetGroups = selectedOrchidGroup
    ? [selectedOrchidGroup]
    : zone
      ? zone.orchidGroups
      : physicalBed
        ? physicalBed.bedZones.flatMap((bedZone) => bedZone.orchidGroups)
        : selectedHouse
          ? house.physicalBeds.flatMap((bed) =>
              bed.bedZones.flatMap((bedZone) => bedZone.orchidGroups),
            )
          : [];
  const totalQuantity = targetGroups.reduce(
    (sum, orchidGroup) => sum + orchidGroup.quantity,
    0,
  );
  const zoneCount = zone
    ? 1
    : physicalBed
      ? physicalBed.bedZones.length
      : house.physicalBeds.reduce((sum, bed) => sum + bed.bedZones.length, 0);
  const selectionType = selection?.type ?? "NONE";
  const selectionId = selectedOrchidGroup
    ? selectedOrchidGroup.id
    : zone
      ? zone.id
      : physicalBed
        ? physicalBed.id
        : selection?.type === "HOUSE"
          ? selection.houseId
          : null;
  const historyLoading = selectedOrchidGroup
    ? orchidGroupHistoryLoading
    : workRecordSummaryLoading;
  const hasTarget = Boolean(
    selectedOrchidGroup || zone || physicalBed || selectedHouse,
  );

  return (
    <section
      aria-busy={historyLoading}
      className="@container h-15.25 shrink-0 border-t border-border"
      data-testid="selected-history"
      data-selection-id={selectionId ?? ""}
      data-selection-type={selectionType}
    >
      <div className="flex h-full items-center gap-5 px-4">
        {hasTarget && selection && selectionPath ? (
          <>
            <SelectionPathButtons
              path={selectionPath}
              selection={selection}
              onSelect={onSelect}
            />
            <dl className="flex shrink-0 gap-5">
              {selectedOrchidGroup ? null : (
                <Figure label="난 묶음 수">{targetGroups.length}개</Figure>
              )}
              <Figure label="총 수량">
                {totalQuantity.toLocaleString("ko-KR")}분
              </Figure>
              {selectedOrchidGroup ? null : (
                <Figure
                  label={zone ? "구역 수" : "하위 구역"}
                  className="@max-[46rem]:hidden"
                >
                  {zoneCount}개
                </Figure>
              )}
              <Figure label="상태">
                {selectedOrchidGroup ? (
                  <span
                    className={cn(
                      selectedOrchidGroup.statusCategory !== "NORMAL" &&
                        "font-semibold",
                    )}
                    style={{
                      color:
                        ORCHID_STATUS_TEXT_COLORS[
                          selectedOrchidGroup.statusCategory
                        ],
                    }}
                  >
                    {selectedOrchidGroup.status}
                  </span>
                ) : (
                  <OrchidStatusCounts groups={targetGroups} />
                )}
              </Figure>
            </dl>
            <span
              aria-hidden="true"
              className="h-9 w-px shrink-0 bg-border @max-[46rem]:hidden"
            />
            {selectedOrchidGroup ? (
              <OrchidGroupActivityView
                key={selectedOrchidGroup.id}
                history={orchidGroupHistory}
                historyPage={orchidGroupHistoryPage}
                historyPageLoading={orchidGroupHistoryPageLoading}
                loading={orchidGroupHistoryLoading}
                lineage={orchidGroupLineage}
                lineageLoading={orchidGroupLineageLoading}
                onOpenCorrection={onOpenCorrection}
                onHistoryPageChange={onOrchidGroupHistoryPageChange}
              />
            ) : (
              <WorkRecordSummaryView
                loading={workRecordSummaryLoading}
                summary={workRecordSummary}
              />
            )}
          </>
        ) : (
          <p className="text-sm text-label">구역 또는 난 묶음을 선택하세요.</p>
        )}
      </div>
    </section>
  );
}

/** From the house down to the group: any unit can be picked, also below the selected one. */
function SelectionPathButtons({
  path,
  selection,
  onSelect,
}: {
  path: SelectionPath;
  selection: OrchidSelection;
  onSelect: (selection: OrchidSelection) => void;
}) {
  const units: Array<{
    label: string;
    target: OrchidSelection;
    disabled?: boolean;
  }> = [
    {
      label: `${path.house.number}동`,
      target: { type: "HOUSE", houseId: path.house.id },
      disabled: !path.loaded,
    },
  ];
  if (path.bed)
    units.push({
      label: `${path.bed.number}다이`,
      target: { type: "PHYSICAL_BED", physicalBedId: path.bed.id },
      disabled: !path.loaded,
    });
  if (path.zone)
    units.push({
      label: path.zone.name,
      target: { type: "BED_ZONE", bedZoneId: path.zone.id },
      disabled: !path.loaded,
    });
  if (path.group)
    units.push({
      label: path.group.name,
      target: { type: "ORCHID_GROUP", orchidGroupId: path.group.id },
    });
  const current = units.findIndex(
    (unit) => unit.target.type === selection.type,
  );

  return (
    <div
      role="group"
      aria-label="선택한 위치"
      className="flex h-8 shrink-0 divide-x divide-input overflow-hidden rounded-sm border border-input bg-white"
    >
      {units.map(({ label, target, disabled }, index) => (
        <button
          key={target.type}
          type="button"
          aria-pressed={index === current}
          disabled={disabled}
          title={target.type === "ORCHID_GROUP" ? label : undefined}
          className={cn(
            "px-3 text-sm whitespace-nowrap outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:text-label",
            target.type === "ORCHID_GROUP" && "max-w-34 truncate",
            index === current
              ? "bg-map-selected-soft font-semibold text-foreground"
              : index > current
                ? "bg-white text-muted-foreground enabled:hover:bg-panel"
                : "bg-white text-foreground-subtle enabled:hover:bg-panel",
          )}
          onClick={() => {
            if (index !== current) onSelect(target);
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function Figure({
  children,
  className,
  label,
}: {
  children: ReactNode;
  className?: string;
  label: string;
}) {
  return (
    <div className={cn("shrink-0 whitespace-nowrap", className)}>
      <dt className="text-meta text-label">{label}</dt>
      <dd className="text-sm text-foreground tabular-nums">{children}</dd>
    </div>
  );
}

function OrchidGroupLineageDetail({
  lineage,
  loading,
}: {
  lineage: OrchidGroupLineage | null;
  loading: boolean;
}) {
  const sources = lineage?.sources ?? [];
  const results = lineage?.results ?? [];
  const transformations = lineage?.transformations ?? [];

  return (
    <div className="mt-3 border-t border-border pt-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-bold text-foreground-subtle">
          난 묶음 계보
        </h3>
        {!loading ? (
          <span className="text-xs text-[#6f7b72]">
            실행 {transformations.length} · 직접 연결{" "}
            {sources.length + results.length}
          </span>
        ) : null}
      </div>
      {loading ? (
        <p className="mt-2 text-xs text-[#5c6a60]">계보 확인 중</p>
      ) : transformations.length === 0 &&
        sources.length === 0 &&
        results.length === 0 ? (
        <p className="mt-2 text-xs text-[#5c6a60]">연결된 계보가 없습니다.</p>
      ) : (
        <div className="mt-2 space-y-2">
          {transformations.map((transformation) => (
            <LineageTransformation
              key={transformation.id}
              transformation={transformation}
            />
          ))}
          {sources.length > 0 || results.length > 0 ? (
            <div className="grid gap-2 lg:grid-cols-2">
              {sources.length > 0 ? (
                <LineageGroup direction="SOURCE" items={sources} />
              ) : null}
              {results.length > 0 ? (
                <LineageGroup direction="RESULT" items={results} />
              ) : null}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

function LineageTransformation({
  transformation,
}: {
  transformation: OrchidGroupLineageTransformation;
}) {
  return (
    <section className="rounded-md border border-[#cfe0d0] bg-muted p-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-bold text-primary-strong">
          {lineageLabel(transformation.relationType)} 실행 · 작업 #
          {transformation.workOperationId}
        </p>
        <p className="text-[#435047]">
          총 투입 {transformation.totalInputQuantity}분 → 총 결과{" "}
          {transformation.totalResultQuantity}분
          {transformation.lossQuantity
            ? ` · 손실 ${transformation.lossQuantity}분`
            : ""}
          {transformation.increaseQuantity
            ? ` · 증식 ${transformation.increaseQuantity}분`
            : ""}
        </p>
      </div>
      <div className="mt-2 grid gap-2 lg:grid-cols-[1fr_auto_1fr] lg:items-stretch">
        <LineageNodes label="원본" nodes={transformation.sources} />
        <div className="hidden items-center font-bold text-primary-strong lg:flex">
          →
        </div>
        <LineageNodes label="결과" nodes={transformation.results} />
      </div>
    </section>
  );
}

function LineageNodes({
  label,
  nodes,
}: {
  label: string;
  nodes: OrchidGroupLineageNode[];
}) {
  return (
    <div className="rounded border bg-white p-2">
      <p className="font-bold text-[#435047]">{label}</p>
      <ul className="mt-1 space-y-1">
        {nodes.map((node) => (
          <li key={node.orchidGroup.id} className="flex justify-between gap-2">
            <span className="truncate">{node.orchidGroup.varietyName}</span>
            <span className="shrink-0 font-semibold">
              작업 {node.quantity ?? "-"}분 · 현재 {node.orchidGroup.quantity}분
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function LineageGroup({
  direction,
  items,
}: {
  direction: "SOURCE" | "RESULT";
  items: OrchidGroupLineageItem[];
}) {
  return (
    <div className="rounded-md border border-[#dce7dc] bg-muted p-2.5">
      <p className="text-xs font-bold text-primary-strong">
        {direction === "SOURCE"
          ? "이 난 묶음의 원본"
          : "이 난 묶음에서 나온 결과"}
      </p>
      <ul className="mt-2 max-h-40 space-y-2 overflow-y-auto pr-1">
        {items.map((item) => {
          const connected =
            direction === "SOURCE"
              ? item.sourceOrchidGroup
              : item.resultOrchidGroup;
          return (
            <li
              key={item.id}
              className="rounded-md border bg-white p-2 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-bold text-foreground">
                    {connected.varietyName}
                  </p>
                  <p className="mt-0.5 text-muted-foreground">
                    {connected.houseNumber}동 {connected.physicalBedNumber}다이{" "}
                    {connected.bedZoneName} · 현재 {connected.quantity}분
                  </p>
                </div>
                <span className="shrink-0 rounded bg-secondary px-1.5 py-0.5 font-semibold text-primary-strong">
                  {lineageLabel(item.relationType)}
                </span>
              </div>
              <p className="mt-1 text-[#435047]">
                투입 {item.sourceQuantity}분 → 결과 {item.resultQuantity}분 ·
                작업 #{item.workOperationId}
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function lineageLabel(relationType: OrchidGroupLineageRelationType) {
  return (
    {
      CREATED_FROM_INBOUND: "입고 생성",
      REPOTTED_TO: "분갈이",
      SPLIT_TO: "분주",
      MERGED_TO: "병합",
      POTTED_TO: "포트 작업",
      CORRECTED_TO: "보정",
      MOVED_TO: "자리 이동",
    } satisfies Record<OrchidGroupLineageRelationType, string>
  )[relationType];
}

function OrchidGroupActivityView({
  history,
  historyPage,
  historyPageLoading,
  lineage,
  lineageLoading,
  loading,
  onOpenCorrection,
  onHistoryPageChange,
}: {
  history: OrchidGroupWorkHistory[];
  historyPage: WorkHistoryPage | null;
  historyPageLoading: boolean;
  lineage: OrchidGroupLineage | null;
  lineageLoading: boolean;
  loading: boolean;
  onOpenCorrection: (workOperationId: number) => void;
  onHistoryPageChange: (page: number) => void;
}) {
  const [detailOpen, setDetailOpen] = useState(false);
  const lineageCount =
    (lineage?.sources.length ?? 0) +
    (lineage?.results.length ?? 0) +
    (lineage?.transformations.length ?? 0);
  const hasDetails = history.length > 0 || lineageLoading || lineageCount > 0;

  return (
    <div className="flex min-w-0 flex-1 items-center gap-4">
      <RecentWork
        loading={loading}
        records={history.slice(0, 2).map((item) => ({
          key: historyItemKey(item),
          label: item.title,
          date: item.workDate,
        }))}
      />
      {hasDetails ? (
        <Button
          variant="outline"
          size="sm"
          aria-expanded={detailOpen}
          onClick={() => {
            if (!detailOpen) onHistoryPageChange(0);
            setDetailOpen((current) => !current);
          }}
        >
          상세 보기
        </Button>
      ) : null}

      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent
          aria-busy={historyPageLoading}
          aria-describedby={undefined}
          className="flex max-h-[min(32rem,calc(100dvh-2rem))] max-w-md flex-col rounded-md border border-input p-3"
          data-history-page={historyPage?.page ?? ""}
          data-history-total-pages={historyPage?.totalPages ?? ""}
          data-testid="history-detail"
          overlayClassName="bg-black/20"
          showCloseButton={false}
        >
          <div className="flex shrink-0 items-center justify-between gap-3">
            <DialogTitle className="text-sm font-bold text-foreground">
              난 묶음 상세
            </DialogTitle>
            <button
              className="text-xs font-semibold text-[#5c6a60]"
              type="button"
              onClick={() => setDetailOpen(false)}
            >
              닫기
            </button>
          </div>
          <div className="mt-2 min-h-0 overflow-y-auto">
            <p className="text-xs font-bold text-foreground-subtle">
              최근 작업
            </p>
            {historyPageLoading ? (
              <p className="mt-2 text-xs text-[#5c6a60]">작업 이력 확인 중</p>
            ) : historyPage && historyPage.content.length > 0 ? (
              <ul className="mt-2 space-y-2">
                {historyPage.content.map((item) => (
                  <ActivityItem
                    detailed
                    item={item}
                    key={historyItemKey(item)}
                    onOpenCorrection={(workOperationId) => {
                      setDetailOpen(false);
                      onOpenCorrection(workOperationId);
                    }}
                  />
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-[#5c6a60]">등록된 작업 없음</p>
            )}
            {historyPage && historyPage.totalPages > 1 ? (
              <div className="mt-3 flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  data-testid="history-page-previous"
                  disabled={historyPage.page === 0 || historyPageLoading}
                  onClick={() => onHistoryPageChange(historyPage.page - 1)}
                >
                  이전
                </button>
                <span>
                  {historyPage.page + 1}/{historyPage.totalPages} · 총{" "}
                  {historyPage.totalElements}건
                </span>
                <button
                  type="button"
                  data-testid="history-page-next"
                  disabled={
                    historyPage.page + 1 >= historyPage.totalPages ||
                    historyPageLoading
                  }
                  onClick={() => onHistoryPageChange(historyPage.page + 1)}
                >
                  다음
                </button>
              </div>
            ) : null}
            {/* <OrchidGroupLineageDetail
                    lineage={lineage}
                    loading={lineageLoading}
                  />  TODO: 난 묶음 관리 페이지 맵 정리 후 활성화 */}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ActivityItem({
  detailed = false,
  item,
  onOpenCorrection,
}: {
  detailed?: boolean;
  item: OrchidGroupWorkHistory;
  onOpenCorrection?: (workOperationId: number) => void;
}) {
  return (
    <li
      className="rounded-md border border-border bg-background px-2 py-0.5 text-[11px]"
      data-testid="history-item"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="truncate font-bold text-foreground">{item.title}</span>
        <span className="shrink-0 text-[#5c6a60]">{item.workDate}</span>
      </div>
      {detailed ? (
        <p className="mt-1 text-[#435047]">{historySourceLabel(item)}</p>
      ) : null}
      {detailed && item.locationSnapshot ? (
        <p className="mt-1 text-muted-foreground">
          당시 {formatLocation(item.locationSnapshot)}
          {item.locationSnapshot.houseId !== item.currentLocation.houseId ||
          item.locationSnapshot.bedZoneId !== item.currentLocation.bedZoneId
            ? ` · 현재 ${formatLocation(item.currentLocation)}`
            : ""}
        </p>
      ) : null}
      {detailed &&
      item.correctable &&
      item.workOperationId != null &&
      onOpenCorrection ? (
        <button
          className="mt-1 rounded-md border border-[#9dcaaa] bg-white px-2 py-0.5 font-semibold text-primary-strong"
          type="button"
          onClick={() => onOpenCorrection(item.workOperationId!)}
        >
          결과 보정
        </button>
      ) : null}
    </li>
  );
}

function historyItemKey(item: OrchidGroupWorkHistory) {
  return `${item.sourceKind}-${item.workOperationId}`;
}

function historySourceLabel(item: OrchidGroupWorkHistory) {
  if (item.sourceKind === "WORK_OPERATION_EFFECT") {
    return "구조 변경 작업으로 연결";
  }
  if (!item.propagated) return "직접 등록";
  return item.sourceScopeType === "HOUSE"
    ? "동 전체 작업에서 적용"
    : item.sourceScopeType === "DERIVED_GROUP"
      ? "자동 그룹 작업에서 적용"
      : item.sourceScopeType === "USER_COLLECTION"
        ? "사용자 그룹 작업에서 적용"
        : "범위 작업에서 적용";
}

function formatLocation(location: OrchidGroupWorkHistory["currentLocation"]) {
  return `${location.houseNumber}동 ${location.physicalBedNumber}다이 ${location.bedZoneName}`;
}

function WorkRecordSummaryView({
  loading,
  summary,
}: {
  loading: boolean;
  summary: WorkRecordSummary;
}) {
  return (
    <>
      <dl className="hidden shrink-0 gap-5 @min-[60rem]:flex">
        <LatestWork label="농약" record={summary.latestByType.pesticide} />
        <LatestWork label="비료" record={summary.latestByType.fertilizer} />
        <LatestWork label="분갈이" record={summary.latestByType.repot} />
      </dl>
      <RecentWork
        loading={loading}
        records={summary.latestRecords.slice(0, 2).map((record) => ({
          key: historyItemKey(record),
          label: record.workType,
          date: record.workDate,
        }))}
      />
    </>
  );
}

function LatestWork({
  label,
  record,
}: {
  label: string;
  record: OrchidGroupWorkHistory | null;
}) {
  return (
    <Figure label={label}>
      {record ? formatShortDate(record.workDate) : "없음"}
    </Figure>
  );
}

function RecentWork({
  loading,
  records,
}: {
  loading: boolean;
  records: Array<{ key: string; label: string; date: string }>;
}) {
  return (
    <div className="min-w-0 flex-1">
      <p className="text-meta text-label">최근 작업</p>
      {loading ? (
        <p className="truncate text-sm text-label">확인 중</p>
      ) : records.length === 0 ? (
        <p className="truncate text-sm text-label">등록된 작업 없음</p>
      ) : (
        <ul className="truncate text-sm text-foreground tabular-nums">
          {records.map((record, index) => (
            <li key={record.key} className="inline" data-testid="history-item">
              {index > 0 ? " · " : null}
              {record.label} {formatShortDate(record.date)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
