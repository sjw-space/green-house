"use client";

import { useRef, useState, type RefObject } from "react";
import { ChevronRight, MoreHorizontal } from "lucide-react";
import { backLayers } from "@/shared/lib/backLayers";
import { cn } from "@/shared/lib/cn";
import { formatShortDate } from "@/shared/lib/dateFormat";
import {
  DetailActionButton,
  DetailHeader,
  DetailStats,
} from "@/shared/ui/DetailCard";
import { folderTabClass } from "@/shared/ui/FilterTabs";
import { PhoneRow } from "@/shared/ui/PhoneRow";
import { Dialog, DialogDescription } from "@/shared/ui/primitives/dialog";
import { SheetContent } from "@/shared/ui/primitives/sheet";
import { StatusBadge } from "@/shared/ui/StatusBadge";
import type { OpenConnectionTask } from "../auction/CollectedAuctionConnectionDialog";
import { CollectedAuctionReview } from "../auction/CollectedAuctionReview";
import { CollectedAuctionSourcePanel } from "../auction/CollectedAuctionSourcePanel";
import {
  truncatedRowsText,
  type CollectedAuctionDetailView,
} from "../auction/collectedAuctionDetailView";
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
  type ResultFilter,
} from "../auction/collectedAuctionDisplay";

/**
 * 휴대폰용 경매 결과 상세: 짧은 요약과 원본 단추, 한 줄 상태 탭, 결과 행 목록. 행의 상세는 PC
 * 화면의 "선택한 행" 내용을 아래 시트로 연다. 시트는 URL의 `row`를 따르므로 뒤로 가기로 닫힌다.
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
      <p className="p-3 text-[0.9375rem] text-muted-foreground" role="status">
        경매일과 경매장을 선택하면 세부 결과를 볼 수 있습니다.
      </p>
    );

  return (
    <section
      aria-label="경매 결과 상세"
      className="@container flex min-h-full min-w-0 flex-col bg-white"
    >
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
        <div className="flex h-[70dvh] min-h-80 flex-col">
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
                  className={`shrink-0 text-sm font-semibold ${rowStatus(sheetRow)?.className}`}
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
  return (
    <DetailHeader
      meta={[
        "경매 결과",
        group.auctionDate ? formatShortDate(group.auctionDate) : "날짜 미확인",
      ]}
      title={group.auctionHouseName ?? "경매장 미확인"}
      actions={
        group.rowAddable ? (
          <DetailActionButton
            className="max-md:hidden"
            onClick={(event) => onAddRow(event.currentTarget)}
          >
            줄 추가
          </DetailActionButton>
        ) : null
      }
      primaryAction={
        <DetailActionButton disabled={sourceDisabled} onClick={onToggleSource}>
          {sourceShown ? "결과 보기" : "원본 보기"}
        </DetailActionButton>
      }
      summary={
        <DetailStats
          items={[
            {
              label: "판매금액",
              value: group.totalSaleAmount?.toLocaleString("ko-KR") ?? "–",
              unit: group.totalSaleAmount == null ? null : "원",
            },
            {
              label: "연결 완료",
              value: (group.confirmedCount ?? 0).toLocaleString("ko-KR"),
              unit: ` / ${(group.resultCount ?? 0).toLocaleString("ko-KR")}건`,
            },
          ]}
        />
      }
    />
  );
}

/** 탭 다섯 개가 한 줄에 들어가도록 줄인 이름. 읽어 주는 이름은 `statusLabels`다. */
const shortLabels: Record<ResultFilter, string> = {
  "": "전체",
  MATCH_PENDING: "대기",
  REVIEW_REQUIRED: "검토",
  CONFIRMED: "완료",
  EXCLUDED: "제외",
};

/** 연결 상태로 거르는 탭. 넘치면 옆으로 민다. */
function ViewTabs({ detail }: { detail: CollectedAuctionDetailView }) {
  const { view, status, filters, loading } = detail;
  return (
    <div
      role="group"
      aria-label="결과 행 보기"
      className="scrollbar-hidden flex shrink-0 gap-1 overflow-x-auto overflow-y-hidden border-b border-input bg-white px-3 pt-2"
    >
      {filters.map(({ value, count }) => {
        const pressed = view === "rows" && status === value;
        const total = (count ?? 0).toLocaleString("ko-KR");
        return (
          <button
            key={value || "all"}
            type="button"
            aria-pressed={pressed}
            aria-label={`${value ? statusLabels[value] : "전체"} ${total}`}
            disabled={loading}
            // Inside a part that scrolls the picked tab cannot hang over the line below.
            className={cn(folderTabClass(pressed), "mb-0 border-b-0")}
            onClick={() => {
              if (pressed) return;
              detail.onViewChange("rows");
              detail.onStatusChange(value);
            }}
          >
            {shortLabels[value]}
            <span className="ml-1 tabular-nums">{total}</span>
          </button>
        );
      })}
    </div>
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
  const { rows, loading, error, truncated } = detail;
  return (
    <div
      ref={rowsRef}
      role="region"
      tabIndex={-1}
      aria-label="수집된 결과 행"
      className="outline-none"
    >
      {error ? (
        <p
          role="alert"
          className="px-3 py-8 text-center text-[0.9375rem] text-destructive"
        >
          {error}
        </p>
      ) : loading ? (
        <p role="status" className="px-3 py-8 text-center text-[0.9375rem]">
          결과 행을 불러오는 중입니다.
        </p>
      ) : rows.length === 0 ? (
        <p className="px-3 py-8 text-center text-[0.9375rem] text-muted-foreground">
          조건에 맞는 세부 행이 없습니다.
        </p>
      ) : (
        <ul>
          {rows.map((row, index) => (
            <ResultLine
              key={rowKey(row)}
              row={row}
              number={index + 1}
              onOpen={() => onOpenRow(row)}
              onOpenMatching={(trigger) => detail.onOpenMatching(trigger, row)}
            />
          ))}
        </ul>
      )}
      {truncated && (
        <p className="px-3 py-2.5 text-sm break-keep text-muted-foreground">
          {truncatedRowsText}
        </p>
      )}
    </div>
  );
}

/**
 * 결과 행 하나. 매칭을 기다리는 행을 누르면 바로 매칭 창이 열리고, 판독값과 후보는 옆의 `⋯`로
 * 본다. 다른 행은 눌러서 본다.
 */
function ResultLine({
  row,
  number,
  onOpen,
  onOpenMatching,
}: {
  row: Result;
  number: number;
  onOpen: () => void;
  onOpenMatching: (trigger: HTMLButtonElement) => void;
}) {
  const memo = memoLabel(row);
  const status = rowStatus(row);
  const canMatch = row.status === "MATCH_PENDING" && row.resultId != null;
  const name = `${label(row.auctionNumber)} · ${rowPlace(row)}`;
  const detailName = `${name} 상세 보기`;
  const excluded = row.status === "EXCLUDED";
  return (
    <li className="flex items-stretch border-b border-border-subtle">
      <button
        type="button"
        aria-label={canMatch ? `${name} 경매 결과 매칭` : detailName}
        className="flex min-h-16.5 min-w-0 flex-1 gap-2 py-2.5 pl-3 text-left focus-visible:-outline-offset-2 active:bg-panel"
        onClick={(event) =>
          canMatch ? onOpenMatching(event.currentTarget) : onOpen()
        }
      >
        <span className="w-5.5 shrink-0 text-right text-sm leading-6 text-muted-foreground tabular-nums">
          {number}
        </span>
        <span className={cn("min-w-0 flex-1", excludedText(row))}>
          <PhoneRow
            title={`${label(row.auctionNumber)} ${label(row.itemName)}`}
            note={gradeLabel(row)}
            status={
              status ? (
                <StatusBadge tone={status.tone}>
                  {status.text === statusLabels.CONFIRMED
                    ? shortLabels.CONFIRMED
                    : status.text}
                </StatusBadge>
              ) : null
            }
            sub={[
              `${numberLabel(row.quantity, "분")} × ${numberLabel(row.unitPrice, "원")}`,
              row.variety,
              memo === "판독 불가" ? "메모 판독 불가" : memo !== "빈칸" && memo,
            ]
              .filter(Boolean)
              .join(" · ")}
            value={numberLabel(row.saleAmount)}
            unit={row.saleAmount == null ? null : "원"}
            muted={excluded}
          />
        </span>
        {canMatch ? null : (
          <ChevronRight
            aria-hidden="true"
            className="mr-3 size-5 shrink-0 self-center text-muted-foreground"
          />
        )}
      </button>
      {canMatch && (
        <button
          type="button"
          aria-label={detailName}
          className="flex w-11 shrink-0 items-center justify-center text-foreground-subtle focus-visible:-outline-offset-2 active:bg-panel"
          onClick={onOpen}
        >
          <MoreHorizontal className="size-5" aria-hidden="true" />
        </button>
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
        <DialogDescription className="text-[0.9375rem] text-foreground-subtle tabular-nums">
          {[row.variety, gradeLabel(row)].filter(Boolean).join(" · ")} ·{" "}
          {numberLabel(row.quantity, "분")} × {numberLabel(row.unitPrice, "원")}{" "}
          ={" "}
          <span className="font-semibold text-foreground">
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
