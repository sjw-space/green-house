"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { useMemo, useRef, useState, type RefObject } from "react";
import { formatShortDate } from "@/shared/lib/dateFormat";
import { useMobileLayout } from "@/shared/lib/useMobileLayout";
import { DataTable } from "@/shared/ui/DataTable";
import {
  DetailCard,
  DetailHeader,
  DetailStats,
  type DetailStatItem,
} from "@/shared/ui/DetailCard";
import { Button } from "@/shared/ui/primitives/button";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { FilterTabs } from "@/shared/ui/FilterTabs";
import { StatusBadge } from "@/shared/ui/StatusBadge";
import { useAuctionResultEntry } from "../../model/useAuctionResultEntry";
import { MobileCollectedAuctionDetail } from "../mobile/MobileCollectedAuctionDetail";
import { CollectedAuctionAddRowDialog } from "./CollectedAuctionAddRowDialog";
import { AuctionMatchingDialog } from "./auction-matching/AuctionMatchingDialog";
import {
  CollectedAuctionConnectionDialog,
  type ConnectionTask,
} from "./CollectedAuctionConnectionDialog";
import { CollectedAuctionReview } from "./CollectedAuctionReview";
import type { CollectedAuctionReviewDetail } from "./collectedAuctionReviewQueries";
import { CollectedAuctionSourcePanel } from "./CollectedAuctionSourcePanel";
import {
  gradeLabel,
  label,
  memoLabel,
  numberLabel,
  rowKey,
  rowPlace,
  rowStatus,
  statusLabels,
  excludedText,
  type Group,
  type Result,
} from "./collectedAuctionDisplay";
import {
  resultDocuments,
  resultStatusFilters,
  type CollectedAuctionDetailView,
  type ResultView,
} from "./collectedAuctionDetailView";
import { useCollectedReviewSync } from "./useCollectedReviewSync";

function RowText({ row, children }: { row: Result; children: string }) {
  return (
    <span title={children} className={excludedText(row)}>
      {children}
    </span>
  );
}

function resultColumns(
  selectedRowId: string | undefined,
  showVariety: boolean,
): ColumnDef<Result>[] {
  const variety: ColumnDef<Result>[] = showVariety
    ? [
        {
          accessorKey: "variety",
          header: "품종",
          size: 100,
          cell: ({ row }) => {
            const variety = label(row.original.variety);
            return <RowText row={row.original}>{variety}</RowText>;
          },
        },
      ]
    : [];
  return [
    {
      accessorKey: "auctionNumber",
      header: "경매번호",
      size: 80,
      meta: { hideable: false },
      cell: ({ row: { original: row } }) => (
        <button
          type="button"
          aria-label={`${label(row.auctionNumber)} · ${rowPlace(row)} 상세 보기`}
          aria-pressed={rowKey(row) === selectedRowId}
          className={`rounded-sm text-left font-semibold underline-offset-4 hover:underline focus-visible:-outline-offset-2 focus-visible:outline-ring ${excludedText(row)}`}
        >
          {label(row.auctionNumber)}
        </button>
      ),
    },
    {
      accessorKey: "itemName",
      header: "품목",
      size: 110,
      cell: ({ row }) => {
        const itemName = label(row.original.itemName);
        return <RowText row={row.original}>{itemName}</RowText>;
      },
    },
    ...variety,
    {
      accessorKey: "grade",
      header: "등급",
      size: 64,
      cell: ({ row }) => {
        const grade = gradeLabel(row.original);
        return <RowText row={row.original}>{grade}</RowText>;
      },
    },
    {
      accessorKey: "quantity",
      header: "수량",
      size: 62,
      meta: { align: "right", cellClassName: "tabular-nums" },
      cell: ({ row }) => (
        <RowText row={row.original}>
          {numberLabel(row.original.quantity, "분")}
        </RowText>
      ),
    },
    {
      accessorKey: "unitPrice",
      header: "단가",
      size: 74,
      meta: { align: "right", cellClassName: "tabular-nums" },
      cell: ({ row }) => (
        <RowText row={row.original}>
          {numberLabel(row.original.unitPrice)}
        </RowText>
      ),
    },
    {
      accessorKey: "saleAmount",
      header: "금액",
      size: 96,
      meta: {
        align: "right",
        cellClassName: "font-semibold tabular-nums",
      },
      cell: ({ row }) => (
        <RowText row={row.original}>
          {numberLabel(row.original.saleAmount)}
        </RowText>
      ),
    },
    {
      accessorKey: "memo",
      header: "메모",
      size: 110,
      cell: ({ row }) => {
        const memo = memoLabel(row.original);
        return (
          <span className={memo === "빈칸" ? "text-muted-foreground" : ""}>
            <RowText row={row.original}>{memo}</RowText>
          </span>
        );
      },
    },
    {
      accessorKey: "status",
      header: "연결 상태",
      size: 108,
      cell: ({ row }) => {
        const status = rowStatus(row.original);
        return status ? (
          <StatusBadge tone={status.tone}>{status.text}</StatusBadge>
        ) : (
          <span className="text-muted-foreground">–</span>
        );
      },
    },
  ];
}

function groupStats(group: Group): DetailStatItem[] {
  const total = group.resultCount ?? 0;
  const confirmed = group.confirmedCount ?? 0;
  const review = group.reviewCount ?? 0;
  const excluded = group.excludedCount ?? 0;
  return [
    {
      label: "연결 완료",
      value: confirmed.toLocaleString("ko-KR"),
      unit: "건",
      sub: `/ 결과 ${total.toLocaleString("ko-KR")}건`,
    },
    {
      label: "매칭 대기",
      value: (group.pendingCount ?? 0).toLocaleString("ko-KR"),
      unit: "건",
      emphasis: (group.pendingCount ?? 0) > 0 ? "info" : "default",
    },
    {
      label: "검토 필요",
      value: review.toLocaleString("ko-KR"),
      unit: "건",
      emphasis: review > 0 ? "warning" : "default",
    },
    ...(excluded > 0
      ? [
          {
            label: "제외",
            value: excluded.toLocaleString("ko-KR"),
            unit: "건",
          },
        ]
      : []),
    {
      label: "판매금액 합계",
      value:
        group.totalSaleAmount == null
          ? "–"
          : group.totalSaleAmount.toLocaleString("ko-KR"),
      unit: group.totalSaleAmount == null ? undefined : "원",
    },
  ];
}

type DetailPanelProps = {
  /** 상태 탭과 쪽에 상관없이 묶음의 결과지를 찾을 결과 행. */
  documentRows: Result[];
  onRowAdded: (resultId: number) => void;
} & Pick<
  CollectedAuctionDetailView,
  | "group"
  | "rows"
  | "selected"
  | "requested"
  | "rowRequested"
  | "loading"
  | "error"
  | "status"
  | "page"
  | "hasNext"
  | "onSelect"
  | "onClearRow"
  | "onStatusChange"
  | "onPageChange"
>;

/**
 * 경매 결과 상세. 매칭 창, 연결 취소·값 정정 창과 결과·원본 보기 상태는 여기 두어, 태블릿을 돌려 PC 화면과
 * 휴대폰 화면이 바뀌어도 이어진다.
 */
export function CollectedAuctionDetailPanel({
  documentRows,
  onRowAdded,
  ...props
}: DetailPanelProps) {
  const mobile = useMobileLayout();
  const focusFallback = useRef<HTMLDivElement>(null);
  const dialogTrigger = useRef<HTMLButtonElement>(null);
  const sync = useCollectedReviewSync();
  const [matching, setMatching] = useState<{
    resultId: number;
    preferredLotId?: number;
  } | null>(null);
  const [connectionTask, setConnectionTask] = useState<{
    task: ConnectionTask;
    resultId: number;
    review: CollectedAuctionReviewDetail;
  } | null>(null);
  const [adding, setAdding] = useState(false);
  const [view, setView] = useState<ResultView>("rows");
  // 직접 입력은 이번 버전에서 의도적으로 막아 두었다(AuctionMatchingDialog manualAction TODO).
  // 진입 버튼을 복구할 때 그대로 쓰도록 제출 경로는 유지한다.
  const resultEntry = useAuctionResultEntry();
  const detail: CollectedAuctionDetailView = {
    ...props,
    view,
    documents: resultDocuments([...documentRows, ...props.rows]),
    filters: resultStatusFilters(props.group, props.status),
    onViewChange: setView,
    onOpenMatching: (trigger, row, preferredLotId) => {
      if (row.resultId == null) return;
      dialogTrigger.current = trigger;
      setMatching({ resultId: row.resultId, preferredLotId });
    },
    onChangeConnection: (trigger, task, row, review) => {
      if (row.resultId == null) return;
      dialogTrigger.current = trigger;
      setConnectionTask({ task, resultId: row.resultId, review });
    },
    onAddRow: (trigger) => {
      dialogTrigger.current = trigger;
      setAdding(true);
    },
  };
  function restoreFocus() {
    if (dialogTrigger.current?.isConnected) dialogTrigger.current.focus();
    else focusFallback.current?.focus();
  }
  function closeConnectionTask(saved?: CollectedAuctionReviewDetail) {
    sync(connectionTask?.resultId, saved);
    setConnectionTask(null);
  }

  function closeAddedRow(saved: CollectedAuctionReviewDetail) {
    sync(saved.id, saved);
    setAdding(false);
    if (saved.id != null) onRowAdded(saved.id);
  }

  const { auctionDate, auctionHouseId } = props.group ?? {};
  return (
    <>
      {mobile === null ? null : mobile ? (
        <MobileCollectedAuctionDetail detail={detail} rowsRef={focusFallback} />
      ) : (
        <DesktopCollectedAuctionDetail
          detail={detail}
          rowsRef={focusFallback}
        />
      )}
      {matching !== null && (
        <AuctionMatchingDialog
          entry={{ type: "result", id: matching.resultId }}
          preferredLotId={matching.preferredLotId}
          onClose={() => setMatching(null)}
          onRestoreFocus={restoreFocus}
          onManualResult={resultEntry.submit}
          loading={resultEntry.pending}
        />
      )}
      {connectionTask !== null && (
        <CollectedAuctionConnectionDialog
          {...connectionTask}
          onSaved={closeConnectionTask}
          onRefresh={() => closeConnectionTask()}
          onClose={() => setConnectionTask(null)}
          onRestoreFocus={restoreFocus}
        />
      )}
      {adding && auctionDate != null && auctionHouseId != null && (
        <CollectedAuctionAddRowDialog
          group={{ ...props.group, auctionDate, auctionHouseId }}
          documents={detail.documents}
          selected={props.selected}
          onSaved={closeAddedRow}
          onClose={() => setAdding(false)}
          onRestoreFocus={restoreFocus}
        />
      )}
    </>
  );
}

function DesktopCollectedAuctionDetail({
  detail,
  rowsRef,
}: {
  detail: CollectedAuctionDetailView;
  /** 결과 행 영역. 매칭 창을 연 단추가 사라지면 초점을 여기로 돌린다. */
  rowsRef: RefObject<HTMLDivElement | null>;
}) {
  const {
    group,
    rows,
    selected,
    loading,
    error,
    status,
    page,
    hasNext,
    view,
    documents,
    filters,
    onSelect,
    onStatusChange,
    onPageChange,
    onViewChange,
    onOpenMatching,
    onChangeConnection,
    onAddRow,
  } = detail;
  const selectedRowId = selected && rowKey(selected);
  const showVariety = rows.some((row) => row.variety);
  const columns = useMemo(
    () => resultColumns(selectedRowId, showVariety),
    [selectedRowId, showVariety],
  );
  const viewToggle = (
    <SegmentedControl
      label="결과 행 보기"
      value={view}
      onChange={onViewChange}
      options={[
        { value: "rows", label: "결과" },
        { value: "source", label: "원본", disabled: documents.size === 0 },
      ]}
    />
  );

  return (
    <DetailCard label="경매 결과 상세" className="flex flex-col">
      {group ? (
        <>
          <DetailHeader
            meta={[
              "경매 결과",
              formatShortDate(group.auctionDate ?? "날짜 미확인"),
            ]}
            title={group.auctionHouseName ?? "경매장 미확인"}
            status={
              (group.reviewCount ?? 0) > 0 ? (
                <StatusBadge tone="orange">
                  검토 {(group.reviewCount ?? 0).toLocaleString("ko-KR")}건
                </StatusBadge>
              ) : null
            }
            primaryAction={
              group.rowAddable && (
                <Button
                  type="button"
                  size="sm"
                  onClick={(event) => onAddRow(event.currentTarget)}
                >
                  줄 추가
                </Button>
              )
            }
          />
          <DetailStats items={groupStats(group)} />
          <div className="flex min-h-[16rem] flex-1 flex-col">
            {view === "source" ? (
              <CollectedAuctionSourcePanel
                documents={documents}
                selected={selected}
                toggle={viewToggle}
              />
            ) : (
              <div
                ref={rowsRef}
                className="flex min-h-0 flex-1 flex-col focus-visible:outline-2 focus-visible:outline-ring"
                role="region"
                aria-label="수집된 결과 행"
                tabIndex={0}
              >
                <div className="min-h-0 flex-1">
                  <DataTable
                    section
                    title="결과 행"
                    filterTabs={
                      <FilterTabs
                        label="연결 상태"
                        value={status}
                        onChange={onStatusChange}
                        disabled={loading}
                        options={filters.map(({ value, count }) => ({
                          value,
                          label: value ? statusLabels[value] : "전체",
                          count: count ?? 0,
                        }))}
                      />
                    }
                    columns={columns}
                    data={rows}
                    emptyMessage="조건에 맞는 세부 행이 없습니다."
                    errorMessage={error}
                    getRowId={rowKey}
                    isLoading={loading}
                    onRowClick={onSelect}
                    selectedRowId={selectedRowId}
                    settingsKey="sales.faxAuctionResultRows"
                    mobileCard={(row) => (
                      <>
                        <span className="flex items-center gap-2">
                          <span className="min-w-0 flex-1 truncate text-base font-bold">
                            {label(row.auctionNumber)} · {label(row.itemName)}
                          </span>
                          <span
                            className={`shrink-0 text-xs font-semibold ${rowStatus(row)?.className}`}
                          >
                            {rowStatus(row)?.text}
                          </span>
                        </span>
                        <span className="mt-1.5 flex items-baseline justify-between gap-2 text-sm">
                          <span className="min-w-0 truncate text-muted-foreground">
                            {gradeLabel(row)} ·{" "}
                            {numberLabel(row.quantity, "분")} ×{" "}
                            {numberLabel(row.unitPrice)}
                          </span>
                          <span className="shrink-0 font-bold tabular-nums">
                            {numberLabel(row.saleAmount)}
                          </span>
                        </span>
                      </>
                    )}
                    actions={viewToggle}
                  />
                </div>
                {(group.excludedCount ?? 0) > 0 && (
                  <p className="shrink-0 px-(--pane-x) pt-1.5 text-meta text-muted-foreground">
                    제외한 줄은 합계와 매칭에서 빠지고, 목록에는 흐리게
                    남습니다.
                  </p>
                )}
                {(page > 0 || hasNext) && (
                  <div
                    className="flex shrink-0 items-center justify-end gap-1 border-t border-border-subtle px-(--pane-x) py-0.5 text-sm tabular-nums"
                    aria-label="페이지 이동"
                  >
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={page === 0 || loading}
                      onClick={() => onPageChange(page - 1)}
                    >
                      이전
                    </Button>
                    <span>{page + 1}쪽</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={!hasNext || loading}
                      onClick={() => onPageChange(page + 1)}
                    >
                      다음
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
          {selected && (
            <CollectedAuctionReview
              key={rowKey(selected)}
              row={selected}
              onOpenMatching={(trigger, preferredLotId) =>
                onOpenMatching(trigger, selected, preferredLotId)
              }
              onChangeConnection={onChangeConnection}
            />
          )}
        </>
      ) : (
        <p className="p-3 text-sm text-muted-foreground" role="status">
          경매일과 경매장을 선택하면 세부 결과를 볼 수 있습니다.
        </p>
      )}
    </DetailCard>
  );
}
