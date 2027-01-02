"use client";

import type { MouseEvent, ReactNode, Ref } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import type { AuctionLot } from "@/entities/farm/types";
import type { Page } from "@/shared/api/page";
import { formatShortDate } from "@/shared/lib/dateFormat";
import {
  DialogFrame,
  DialogList,
  DialogNotice,
  DialogSection,
} from "@/shared/ui/DialogFrame";
import type { AuctionArrival, AuctionFollowUp } from "../../api/types";
import { Button } from "@/shared/ui/primitives/button";

export function AuctionFarmReturnDialog({
  lot,
  summary,
  arrivals,
  pageIndex,
  blocked,
  feedback,
  contentRef,
  onClose,
  onReturnFocus,
  onPageChange,
  onArrival,
  onCancelArrival,
}: {
  lot: AuctionLot;
  summary: AuctionFollowUp;
  arrivals: UseQueryResult<Page<AuctionArrival>, Error>;
  pageIndex: number;
  blocked: boolean;
  feedback: ReactNode;
  contentRef: Ref<HTMLDivElement>;
  onClose: () => void;
  onReturnFocus: () => void;
  onPageChange: (page: number) => void;
  onArrival: (event: MouseEvent<HTMLButtonElement>) => void;
  onCancelArrival: (
    arrival: AuctionArrival,
    event: MouseEvent<HTMLButtonElement>,
  ) => void;
}) {
  const page = arrivals.data;
  return (
    <DialogFrame
      ref={contentRef}
      title="농장 반환"
      context={`출하 품목 #${lot.id} · ${lot.varietyName}`}
      width="max-w-2xl"
      facts={[
        {
          label: "도착 대기",
          value: `${summary.pendingQuantity.toLocaleString()}분`,
        },
        ...(summary.inferredReturnQuantity > 0
          ? [
              {
                label: "과거 반환 추정",
                value: `${summary.inferredReturnQuantity.toLocaleString()}분 · 실제 도착과 구분됩니다.`,
              },
            ]
          : []),
      ]}
      error={
        arrivals.error ? (
          <>
            도착 이력을 조회하지 못했습니다.{" "}
            <button
              type="button"
              className="font-semibold underline"
              onClick={() => void arrivals.refetch()}
            >
              다시 조회
            </button>
          </>
        ) : null
      }
      closeLabel="닫기"
      actions={
        <Button
          type="button"
          disabled={blocked || summary.arrivalAllowed !== true}
          onClick={onArrival}
        >
          실제 도착 등록
        </Button>
      }
      returnFocus={onReturnFocus}
      onClose={onClose}
    >
      {feedback ? <div className="space-y-2">{feedback}</div> : null}
      <DialogSection
        title="실제 도착 이력"
        action={
          page ? (
            <nav
              className="flex items-center gap-1.5 text-meta"
              aria-label="도착 이력 페이지"
            >
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pageIndex <= 0 || arrivals.isFetching}
                onClick={() => onPageChange(pageIndex - 1)}
              >
                이전
              </Button>
              <span className="tabular-nums">
                {pageIndex + 1} / {Math.max(1, page.totalPages)}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={
                  pageIndex + 1 >= page.totalPages || arrivals.isFetching
                }
                onClick={() => onPageChange(pageIndex + 1)}
              >
                다음
              </Button>
            </nav>
          ) : null
        }
      >
        {arrivals.isPending ? (
          <DialogNotice>
            <p role="status">도착 이력을 불러오는 중입니다.</p>
          </DialogNotice>
        ) : null}
        {page?.content.length === 0 ? (
          <DialogNotice>기록된 실제 도착이 없습니다.</DialogNotice>
        ) : null}
        {page?.content.length ? (
          <DialogList>
            {page.content.map((arrival) => (
              <li
                key={arrival.id}
                className="flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p>
                    {formatShortDate(arrival.arrivalDate)} ·{" "}
                    {arrival.quantity.toLocaleString()}분 ·{" "}
                    {arrival.canceledAt ? "도착 취소됨" : "실제 도착"}
                  </p>
                  <p className="text-meta text-muted-foreground">
                    {arrival.recordOnly
                      ? "재고 반영 없이 기록만 등록"
                      : `생성 난 묶음 #${arrival.orchidGroupId}`}{" "}
                    · {arrival.worker || "담당자 미지정"}
                  </p>
                  {arrival.cancellationReason ? (
                    <p className="text-meta">
                      취소 사유: {arrival.cancellationReason}
                    </p>
                  ) : null}
                </div>
                <Button
                  type="button"
                  disabled={blocked || arrival.cancellationAllowed !== true}
                  variant="outline"
                  size="sm"
                  className="shrink-0 max-lg:h-10 max-lg:px-3"
                  onClick={(event) => onCancelArrival(arrival, event)}
                >
                  도착 취소 정정
                </Button>
              </li>
            ))}
          </DialogList>
        ) : null}
      </DialogSection>
    </DialogFrame>
  );
}
