import { useRef, useState, type MouseEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { AuctionLot } from "@/entities/farm/types";
import { formatShortDate } from "@/shared/lib/dateFormat";
import {
  Dialog,
  DialogActions,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/shared/ui/primitives/dialog";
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
    <section className="border-b border-[#e5e9e3] px-3 py-2">
      <h3 ref={heading} tabIndex={-1} className="mb-2 text-sm font-bold">
        확인 필요
      </h3>
      <ul className="space-y-2">
        {lot.openReviews.map((item) => (
          <li
            key={item.id}
            className="flex flex-wrap items-start justify-between gap-2 rounded-md border border-[#f3c9c9] bg-[#fff7f7] px-3 py-2 text-xs"
          >
            <div className="min-w-0">
              <strong className="block text-sm text-[#1f2a22]">
                {auctionReviewLabel(item)}
                {item.reviewType === "WINDOW_EXPIRED"
                  ? ` · ${lot.waitingQuantity.toLocaleString()}분 남음`
                  : ""}
              </strong>
              <p className="mt-1 text-[#5c6960]">
                {auctionReviewDescription(item)}
              </p>
              <p className="mt-1 text-[#738077]">
                {formatShortDate(item.openedAt)} 열림
                {item.windowEndDate
                  ? ` · 경매 기간 ${formatShortDate(item.windowEndDate)} 종료`
                  : ""}
              </p>
            </div>
            <div className="flex gap-2">
              {onDecideRemainder && item.reviewType === "WINDOW_EXPIRED" && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 max-lg:h-10"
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
                  size="sm"
                  className="h-7 max-lg:h-10"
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

      <Dialog
        open={review !== null}
        confirmDiscard
        onOpenChange={(open) => {
          if (!open && !dismissal.isPending) setTarget(null);
        }}
      >
        {review && (
          <DialogContent
            className="max-w-sm rounded-lg p-5"
            phoneSheet={{ title: "검토 닫기" }}
            showCloseButton={false}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              const button = trigger.current;
              (button?.isConnected ? button : heading.current)?.focus();
            }}
          >
            <DialogBody className="space-y-4 max-lg:pt-0">
              <DialogTitle className="text-lg font-bold max-lg:hidden">
                검토 닫기
              </DialogTitle>
              <DialogDescription className="text-sm text-[#435047]">
                {auctionReviewLabel(review)} 검토를 수량 변경 없이 닫습니다.
                닫는 사유를 남겨 주세요.
              </DialogDescription>
              <form
                className="space-y-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!target || reason.trim() === "") return;
                  dismissal.mutate(target);
                }}
              >
                <label className="block text-xs font-semibold">
                  닫는 사유
                  <textarea
                    value={reason}
                    required
                    maxLength={500}
                    onChange={(event) => setReason(event.target.value)}
                    className="mt-1 min-h-16 w-full rounded border border-border p-2 text-sm"
                  />
                </label>
                {dismissal.error && (
                  <p role="alert" className="text-sm text-red-700">
                    {dismissal.error.message}
                  </p>
                )}
                <DialogActions className="flex justify-end gap-2">
                  <DialogClose asChild>
                    <Button
                      type="button"
                      className="max-lg:hidden"
                      variant="outline"
                      disabled={dismissal.isPending}
                    >
                      취소
                    </Button>
                  </DialogClose>
                  <Button
                    type="submit"
                    className="font-bold"
                    disabled={dismissal.isPending || reason.trim() === ""}
                  >
                    {dismissal.isPending ? "닫는 중…" : "검토 닫기"}
                  </Button>
                </DialogActions>
              </form>
            </DialogBody>
          </DialogContent>
        )}
      </Dialog>
    </section>
  );
}
