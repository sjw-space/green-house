"use client";

import { useRef, useState, type ReactNode, type RefObject } from "react";
import { backLayers } from "@/shared/lib/backLayers";
import { cn } from "@/shared/lib/cn";
import { DetailHeader } from "@/shared/ui/DetailCard";
import { Button } from "@/shared/ui/primitives/button";
import { Dialog, DialogDescription } from "@/shared/ui/primitives/dialog";
import { SheetContent } from "@/shared/ui/primitives/sheet";
import { StatusBadge } from "@/shared/ui/StatusBadge";
import type { OpenConnectionTask } from "../auction/CollectedAuctionConnectionDialog";
import { CollectedAuctionReview } from "../auction/CollectedAuctionReview";
import { CollectedAuctionSourcePanel } from "../auction/CollectedAuctionSourcePanel";
import type { CollectedAuctionDetailView } from "../auction/collectedAuctionDetailView";
import {
  gradeLabel,
  label,
  memoLabel,
  numberLabel,
  rowKey,
  rowPlace,
  rowStatus,
  excludedText,
  statusLabels,
  type Group,
  type Result,
} from "../auction/collectedAuctionDisplay";

/**
 * 휴대폰용 경매 결과 상세: 짧은 요약과 원본 단추, 한 줄 상태 탭, 처리 단추가 달린 결과 행 카드.
 * 행을 누르면 PC 화면의 "선택한 행" 내용을 아래 시트로 연다. 시트는 URL의 `row`를 따르므로
 * 뒤로 가기로 닫힌다.
 */
export function MobileCollectedAuctionDetail({
  detail,
  rowsRef,
}: {
  detail: CollectedAuctionDetailView;
  /** 결과 행 영역. 매칭 창을 연 단추가 사라지면 초점을 여기로 돌린다. */
  rowsRef: RefObject<HTMLDivElement | null>;
}) {
  const { group, requested, rowRequested, onSelect, onClearRow } = detail;
  // 이 화면에서 행을 눌러 기록을 하나 쌓았는지. 닫을 때 그 기록으로 되돌아간다.
  const pushedRow = useRef(false);
  // 매칭이나 정정으로 행이 지금 탭에서 빠져도 열린 시트는 그 행을 계속 보여 준다.
  const [shownRow, setShownRow] = useState(requested);
  if (requested && requested !== shownRow) setShownRow(requested);
  const sheetRow = rowRequested ? (requested ?? shownRow) : undefined;

  function openRow(row: Result) {
    pushedRow.current = true;
    onSelect(row);
  }

  function closeRow() {
    if (pushedRow.current) {
      pushedRow.current = false;
      backLayers().leaveEntry();
    } else onClearRow();
  }

  if (!group)
    return (
      <p className="p-3 text-sm text-muted-foreground" role="status">
        경매일과 경매장을 선택하면 세부 결과를 볼 수 있습니다.
      </p>
    );

  return (
    <section aria-label="경매 결과 상세" className="flex min-w-0 flex-col pb-3">
      <GroupSummary
        group={group}
        sourceShown={detail.view === "source"}
        sourceDisabled={detail.documents.size === 0}
        onAddRow={detail.onAddRow}
        onToggleSource={() =>
          detail.onViewChange(detail.view === "source" ? "rows" : "source")
        }
      />
      <ViewTabs detail={detail} />
      {detail.view === "source" ? (
        <div className="flex h-[70dvh] min-h-80 flex-col px-3 pt-2">
          <CollectedAuctionSourcePanel
            documents={detail.documents}
            selected={detail.selected}
            numberedDocuments
            toggle={null}
          />
        </div>
      ) : (
        <ResultRows detail={detail} rowsRef={rowsRef} onOpenRow={openRow} />
      )}
      <Dialog
        backLayer={false}
        open={sheetRow !== undefined}
        onOpenChange={(open) => {
          if (!open) closeRow();
        }}
      >
        {sheetRow && (
          <SheetContent
            title={
              <span className="flex items-center gap-2">
                <span className="min-w-0 truncate">
                  {label(sheetRow.auctionNumber)} · {label(sheetRow.itemName)}
                </span>
                <span
                  className={`shrink-0 text-xs font-semibold ${rowStatus(sheetRow)?.className}`}
                >
                  {rowStatus(sheetRow)?.text}
                </span>
              </span>
            }
          >
            <RowSheet
              row={sheetRow}
              onOpenMatching={(trigger, preferredLotId) =>
                detail.onOpenMatching(trigger, sheetRow, preferredLotId)
              }
              onChangeConnection={detail.onChangeConnection}
            />
          </SheetContent>
        )}
      </Dialog>
    </section>
  );
}

function GroupSummary({
  group,
  sourceShown,
  sourceDisabled,
  onAddRow,
  onToggleSource,
}: {
  group: Group;
  sourceShown: boolean;
  sourceDisabled: boolean;
  onAddRow: (trigger: HTMLButtonElement) => void;
  onToggleSource: () => void;
}) {
  const total = group.resultCount ?? 0;
  const review = group.reviewCount ?? 0;
  return (
    <section className="min-w-0 bg-white">
      <DetailHeader
        meta={["경매 결과", group.auctionDate ?? "날짜 미확인"]}
        title={group.auctionHouseName ?? "경매장 미확인"}
        status={
          review > 0 ? (
            <StatusBadge tone="orange">
              검토 {review.toLocaleString("ko-KR")}건
            </StatusBadge>
          ) : null
        }
      />
      <div className="flex items-center justify-between gap-3 px-3 pt-2.5">
        <dl className="min-w-0">
          <SummaryStat label="판매금액">
            {group.totalSaleAmount == null
              ? "–"
              : `${group.totalSaleAmount.toLocaleString("ko-KR")}원`}
          </SummaryStat>
        </dl>
        {group.rowAddable && (
          <Button
            type="button"
            className="ml-auto h-10 shrink-0 px-3 text-sm max-md:hidden"
            onClick={(event) => onAddRow(event.currentTarget)}
          >
            줄 추가
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          className="h-10 shrink-0 px-3 text-sm"
          disabled={sourceDisabled}
          onClick={onToggleSource}
        >
          {sourceShown ? "결과 보기" : "원본 보기"}
        </Button>
      </div>
      <dl className="grid grid-cols-[auto_auto_auto] justify-between gap-x-3 px-3 pt-1.5 pb-2.5">
        <SummaryStat label="연결 완료" valueClassName="text-primary-strong">
          {(group.confirmedCount ?? 0).toLocaleString("ko-KR")}
          <span className="ml-0.5 text-xs font-medium text-muted-foreground">
            / {total.toLocaleString("ko-KR")}건
          </span>
        </SummaryStat>
        <SummaryStat label="매칭 대기">
          {(group.pendingCount ?? 0).toLocaleString("ko-KR")}건
        </SummaryStat>
        <SummaryStat
          label="검토 필요"
          valueClassName={review > 0 ? "text-warning" : undefined}
        >
          {review.toLocaleString("ko-KR")}건
        </SummaryStat>
      </dl>
    </section>
  );
}

function SummaryStat({
  label,
  valueClassName,
  children,
}: {
  label: string;
  valueClassName?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          "text-base font-bold whitespace-nowrap tabular-nums",
          valueClassName,
        )}
      >
        {children}
      </dd>
    </div>
  );
}

/** 연결 상태 필터를 한 줄 탭으로. 넘치면 옆으로 민다. */
function ViewTabs({ detail }: { detail: CollectedAuctionDetailView }) {
  const { view, status, filters, loading } = detail;
  return (
    <div
      role="group"
      aria-label="결과 행 보기"
      className="scrollbar-hidden flex overflow-x-auto border-y border-border bg-white px-1.5"
    >
      {filters.map(({ value, count }) => (
        <ViewTab
          key={value || "all"}
          pressed={view === "rows" && status === value}
          disabled={loading}
          onClick={() => {
            detail.onViewChange("rows");
            detail.onStatusChange(value);
          }}
        >
          {value ? statusLabels[value] : "전체"}
          <span className="ml-1 tabular-nums">
            {(count ?? 0).toLocaleString("ko-KR")}
          </span>
        </ViewTab>
      ))}
    </div>
  );
}

function ViewTab({
  pressed,
  disabled,
  onClick,
  children,
}: {
  pressed: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      disabled={disabled}
      className={cn(
        "flex h-11 shrink-0 items-center border-b-2 px-2.5 text-sm whitespace-nowrap disabled:opacity-50",
        pressed
          ? "border-primary font-bold text-primary-strong"
          : "border-transparent font-medium text-foreground-subtle",
      )}
      onClick={() => {
        if (!pressed) onClick();
      }}
    >
      {children}
    </button>
  );
}

function ResultRows({
  detail,
  rowsRef,
  onOpenRow,
}: {
  detail: CollectedAuctionDetailView;
  rowsRef: RefObject<HTMLDivElement | null>;
  onOpenRow: (row: Result) => void;
}) {
  const { rows, loading, error, page, hasNext, onPageChange } = detail;
  return (
    <div
      ref={rowsRef}
      role="region"
      tabIndex={-1}
      aria-label="수집된 결과 행"
      className="flex flex-col gap-2 px-3 pt-2 outline-none"
    >
      {error ? (
        <p role="alert" className="py-6 text-center text-sm text-destructive">
          {error}
        </p>
      ) : loading ? (
        <p role="status" className="py-6 text-center text-sm">
          결과 행을 불러오는 중입니다.
        </p>
      ) : rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          조건에 맞는 세부 행이 없습니다.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((row) => (
            <ResultCard
              key={rowKey(row)}
              row={row}
              onOpen={() => onOpenRow(row)}
              onOpenMatching={(trigger) => detail.onOpenMatching(trigger, row)}
            />
          ))}
        </ul>
      )}
      {(page > 0 || hasNext) && (
        <nav
          aria-label="결과 행 페이지"
          className="flex items-center justify-between gap-2"
        >
          <Button
            type="button"
            variant="outline"
            className="h-11 min-w-20"
            disabled={page === 0 || loading}
            onClick={() => onPageChange(page - 1)}
          >
            이전
          </Button>
          <span className="text-sm tabular-nums">{page + 1}쪽</span>
          <Button
            type="button"
            variant="outline"
            className="h-11 min-w-20"
            disabled={!hasNext || loading}
            onClick={() => onPageChange(page + 1)}
          >
            다음
          </Button>
        </nav>
      )}
    </div>
  );
}

function ResultCard({
  row,
  onOpen,
  onOpenMatching,
}: {
  row: Result;
  onOpen: () => void;
  onOpenMatching: (trigger: HTMLButtonElement) => void;
}) {
  const memo = memoLabel(row);
  const needsReview =
    row.status === "REVIEW_REQUIRED" || row.status === "CORRECTION_REQUIRED";
  const canMatch = row.status === "MATCH_PENDING" && row.resultId != null;
  return (
    <li className="rounded-md border border-border bg-white shadow-sm">
      <button
        type="button"
        aria-label={`${label(row.auctionNumber)} · ${rowPlace(row)} 상세 보기`}
        className="block w-full px-3.5 pt-3 pb-2.5 text-left"
        onClick={onOpen}
      >
        <span className="flex items-center gap-2">
          <span className="shrink-0 text-sm font-bold tabular-nums">
            {label(row.auctionNumber)}
          </span>
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">
            {label(row.itemName)}{" "}
            <span className="text-xs font-medium text-muted-foreground">
              {[row.variety, gradeLabel(row)].filter(Boolean).join(" · ")}
            </span>
          </span>
          <span
            className={`shrink-0 text-xs font-semibold ${rowStatus(row)?.className}`}
          >
            {rowStatus(row)?.text}
          </span>
        </span>
        <span
          className={`mt-1 flex items-baseline justify-between gap-2 text-sm ${excludedText(row)}`}
        >
          <span className="min-w-0 truncate text-foreground-subtle tabular-nums">
            {numberLabel(row.quantity, "분")} ×{" "}
            {numberLabel(row.unitPrice, "원")}
          </span>
          <span className="shrink-0 font-bold tabular-nums">
            {numberLabel(row.saleAmount, "원")}
          </span>
        </span>
        {memo !== "빈칸" && (
          <span className="mt-0.5 block truncate text-xs text-muted-foreground">
            메모 {memo}
          </span>
        )}
      </button>
      {(canMatch || needsReview) && (
        <div className="px-3.5 pb-3">
          {canMatch ? (
            <Button
              type="button"
              className="h-11 w-full text-sm"
              onClick={(event) => onOpenMatching(event.currentTarget)}
            >
              경매 결과 매칭
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              className="h-11 w-full text-sm"
              onClick={onOpen}
            >
              판독값 확인
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

function RowSheet({
  row,
  onOpenMatching,
  onChangeConnection,
}: {
  row: Result;
  onOpenMatching: (trigger: HTMLButtonElement, preferredLotId?: number) => void;
  onChangeConnection: OpenConnectionTask;
}) {
  const memo = memoLabel(row);
  return (
    <>
      <div>
        <DialogDescription className="text-sm text-foreground-subtle tabular-nums">
          {[row.variety, gradeLabel(row)].filter(Boolean).join(" · ")} ·{" "}
          {numberLabel(row.quantity, "분")} × {numberLabel(row.unitPrice, "원")}{" "}
          ={" "}
          <span className="font-bold text-foreground">
            {numberLabel(row.saleAmount, "원")}
          </span>
        </DialogDescription>
        {memo !== "빈칸" && (
          <p className="mt-0.5 text-sm text-muted-foreground">메모 {memo}</p>
        )}
      </div>
      <CollectedAuctionReview
        key={rowKey(row)}
        row={row}
        onOpenMatching={onOpenMatching}
        onChangeConnection={onChangeConnection}
      />
    </>
  );
}
