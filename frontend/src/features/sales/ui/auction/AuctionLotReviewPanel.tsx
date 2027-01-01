import { useId, useRef, useState, type MouseEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { AuctionLot } from "@/entities/farm/types";
import { formatShortDate } from "@/shared/lib/dateFormat";
import { DialogFrame, DialogNotice } from "@/shared/ui/DialogFrame";
import { FormField } from "@/shared/ui/FormField";
import { CardFields, CardRow } from "@/shared/ui/CardFields";
import { Input } from "@/shared/ui/primitives/input";
import { Button } from "@/shared/ui/primitives/button";
import { dismissAuctionLotReview } from "../../api/salesApi";
import {
  auctionReviewDescription,
  auctionReviewLabel,
} from "../../lib/auctionDisplay";
import { salesQueryKeys } from "../../model/salesQueryKeys";

type DismissTarget = { lotId: number; reviewId: number };

/** 열린 검토 목록과 검토 닫기. 닫을 수 있는지는 lot의 availableActions로 판단한다. */
export function AuctionLotReviewPanel({
  lot,
  decisionBlocked,
  onDecideRemainder,
}: {
  lot: AuctionLot;
  decisionBlocked: boolean;
  /** 유찰 결과가 없어 타임라인에서 처리할 수 없는 잔량일 때만 넘긴다. */
  onDecideRemainder?: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
  const formId = useId();
  const [target, setTarget] = useState<DismissTarget | null>(null);
  const [reason, setReason] = useState("");
  const trigger = useRef<HTMLButtonElement | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const client = useQueryClient();
  const dismissal = useMutation({
    mutationFn: ({ lotId, reviewId }: DismissTarget) =>
      dismissAuctionLotReview(lotId, reviewId, { reason: reason.trim() }),
    onSuccess: (updated) => {
      setTarget(null);
      client.setQueryData(salesQueryKeys.auction.lot(updated.id), updated);
      void client.invalidateQueries({ queryKey: salesQueryKeys.auction.all });
    },
    onError: () => {
      // 이미 닫힌 검토(409) 등은 최신 lot을 다시 읽어 목록을 맞춘다.
      void client.invalidateQueries({ queryKey: salesQueryKeys.auction.all });
    },
  });

  if (lot.openReviews.length === 0) return null;

  const canDismiss = lot.availableActions.includes("DISMISS_REVIEW");
  const review =
    target?.lotId === lot.id
      ? (lot.openReviews.find(({ id }) => id === target.reviewId) ?? null)
      : null;

  return (
    <section className="border-b border-border-subtle px-(--pane-x) py-2 lg:border-border-strong lg:py-2.5">
      <h3
        ref={heading}
        tabIndex={-1}
        className="mb-2 text-sm font-bold lg:mb-1 lg:font-semibold"
      >
        확인 필요
        <span className="ml-1 font-normal text-foreground-subtle">
          {lot.openReviews.length}건
        </span>
      </h3>
      <ul className="space-y-2">
        {lot.openReviews.map((item) => (
          <li
            key={item.id}
            className="flex flex-wrap items-start justify-between gap-2 text-xs max-lg:rounded-md max-lg:border max-lg:border-destructive-border max-lg:px-3 max-lg:py-2 lg:flex-nowrap lg:gap-4 lg:text-sm"
          >
            <div className="min-w-0">
              <strong className="block text-sm font-semibold text-destructive">
                {auctionReviewLabel(item)}
                {item.reviewType === "WINDOW_EXPIRED"
                  ? ` · ${lot.waitingQuantity.toLocaleString()}분 남음`
                  : ""}
              </strong>
              <p className="break-keep text-foreground max-lg:mt-1">
                {auctionReviewDescription(item)}
              </p>
              <p className="text-muted-foreground tabular-nums max-lg:mt-1 lg:text-meta">
                {formatShortDate(item.openedAt)} 열림
                {item.windowEndDate
                  ? ` · 경매 기간 ${formatShortDate(item.windowEndDate)} 종료`
                  : ""}
              </p>
            </div>
            <div className="flex shrink-0 gap-1.5">
              {onDecideRemainder && item.reviewType === "WINDOW_EXPIRED" && (
                <Button
                  type="button"
                  variant="outline"
                  className="max-lg:h-10 max-lg:px-3 max-lg:text-sm"
                  disabled={decisionBlocked}
                  onClick={onDecideRemainder}
                >
                  잔량 처리
                </Button>
              )}
              {canDismiss && (
                <Button
                  type="button"
                  variant="outline"
                  className="max-lg:h-10 max-lg:px-3 max-lg:text-sm"
                  onClick={(event) => {
                    trigger.current = event.currentTarget;
                    dismissal.reset();
                    setReason("");
                    setTarget({ lotId: lot.id, reviewId: item.id });
                  }}
                >
                  검토 닫기
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>

      {review ? (
        <DialogFrame
          title="검토 닫기"
          context={auctionReviewLabel(review)}
          width="max-w-md"
          form
          saving={dismissal.isPending}
          error={dismissal.error?.message}
          actions={
            <Button
              form={formId}
              type="submit"
              disabled={dismissal.isPending || reason.trim() === ""}
            >
              {dismissal.isPending ? "닫는 중…" : "검토 닫기"}
            </Button>
          }
          returnFocus={() => {
            const button = trigger.current;
            (button?.isConnected ? button : heading.current)?.focus();
          }}
          onClose={() => setTarget(null)}
        >
          <form
            id={formId}
            onSubmit={(event) => {
              event.preventDefault();
              if (!target || reason.trim() === "") return;
              dismissal.mutate(target);
            }}
          >
            <DialogNotice>
              수량 변경 없이 닫습니다. 닫는 사유를 남겨 주세요.
            </DialogNotice>
            <CardFields>
              <CardRow>
                <FormField label="닫는 사유" required>
                  <Input
                    value={reason}
                    required
                    maxLength={500}
                    onChange={(event) => setReason(event.target.value)}
                  />
                </FormField>
              </CardRow>
            </CardFields>
          </form>
        </DialogFrame>
      ) : null}
    </section>
  );
}
