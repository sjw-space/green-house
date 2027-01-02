import { useId } from "react";
import { ArrowRight } from "lucide-react";
import type { AuctionLot } from "@/entities/farm/types";
import { cn } from "@/shared/lib/cn";
import { DialogFootBar } from "@/shared/ui/DialogFrame";
import { Button } from "@/shared/ui/primitives/button";
import { formatAmount } from "./matchingPaneStyles";
import type { useMatchingSession } from "./useMatchingSession";

type LotHistory = Pick<AuctionLot, "attempts" | "failedCount">;

export function compareWithWaiting(
  waiting: number | undefined,
  count: number,
  quantity: number,
) {
  if (waiting == null || count === 0) return undefined;
  if (quantity === waiting)
    return {
      color: "text-primary-strong",
      label: "대기 수량과 같음",
      text: "대기 수량과 같음",
    };
  return quantity > waiting
    ? {
        color: "text-destructive",
        label: "대기 수량보다 많음",
        text: `${formatAmount(quantity - waiting)}분 초과`,
      }
    : {
        color: "text-warning",
        label: "대기 수량보다 적음",
        text: `연결하면 ${formatAmount(waiting - quantity)}분 남음`,
      };
}

export function auctionHistorySummary(
  lotDetail: LotHistory | undefined,
  unavailable: boolean,
) {
  if (!lotDetail)
    return unavailable
      ? "경매 이력을 불러오지 못했습니다"
      : "경매 이력 조회 중…";
  const lastRound = lotDetail.attempts.reduce(
    (latest, attempt) =>
      attempt.attemptStatus === "RETURN_INFERRED"
        ? latest
        : Math.max(latest, attempt.attemptNo),
    0,
  );
  return `${lastRound ? `경매 ${formatAmount(lastRound)}회차까지 진행` : "경매 이력 없음"} · 유찰 ${formatAmount(lotDetail.failedCount)}회`;
}

/** What is joined to what, on the line of the button that does it. */
export function MatchingActionBar({
  session,
}: {
  session: Pick<
    ReturnType<typeof useMatchingSession>,
    | "currentLot"
    | "lotDetail"
    | "single"
    | "picked"
    | "quantity"
    | "amount"
    | "pending"
    | "directBusy"
    | "valid"
    | "error"
    | "notice"
    | "completed"
    | "quantityExceeded"
    | "confirmSelection"
  >;
}) {
  const confirmDescriptionId = useId();
  const { currentLot: lot, quantity, pending, notice } = session;
  const count = session.picked.size;
  const comparison = compareWithWaiting(lot?.waiting, count, quantity);
  const exceeded =
    session.quantityExceeded && quantity > (lot?.waiting ?? Infinity);
  const confirmDescription =
    lot && count > 0
      ? `출하 품목 #${lot.lotId}에 결과 ${count}건 · ${formatAmount(quantity)}분 연결`
      : undefined;
  const history = auctionHistorySummary(
    session.lotDetail.data,
    session.lotDetail.isError,
  );

  return (
    <>
      <DialogFootBar
        saving={pending}
        savingNote={null}
        closeLabel="닫기"
        error={session.error}
        note={
          <span
            role="group"
            aria-label="연결할 항목"
            className="flex items-center gap-3 text-sm whitespace-nowrap text-foreground tabular-nums"
          >
            <span
              role="group"
              aria-label="연결할 출하 품목"
              className={cn(
                "flex items-center gap-2",
                lot && "min-w-44 shrink-[9999]",
              )}
            >
              {lot ? (
                <>
                  <strong
                    className="min-w-16 shrink truncate font-semibold"
                    title={[lot.variety, lot.grade].filter(Boolean).join(" · ")}
                  >
                    #{lot.lotId}{" "}
                    {[lot.variety, lot.grade].filter(Boolean).join(" · ")}
                  </strong>
                  <span className="shrink-0">
                    대기 {formatAmount(lot.waiting)}분
                  </span>
                  {/* Gives way first: a name that is short of even a pixel ends in `…`. */}
                  <span
                    className="min-w-0 shrink-[9999] truncate text-meta text-muted-foreground"
                    title={history}
                  >
                    {history}
                  </span>
                </>
              ) : (
                <span className="text-muted-foreground">
                  출하 품목을 고르세요
                </span>
              )}
            </span>
            <ArrowRight
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground"
            />
            <span
              role="group"
              aria-label="연결할 경매 결과"
              className="flex shrink-0 items-center gap-2"
            >
              {count > 0 ? (
                <>
                  <strong className="font-semibold">
                    {count === 1 && session.single?.auctionNumber
                      ? session.single.auctionNumber
                      : `결과 ${formatAmount(count)}건`}{" "}
                    {formatAmount(quantity)}분
                  </strong>
                  <span>{formatAmount(session.amount)}원</span>
                  {comparison && (
                    <strong className={cn("font-semibold", comparison.color)}>
                      {comparison.text}
                    </strong>
                  )}
                </>
              ) : (
                <span className="text-muted-foreground">
                  경매 결과를 고르세요
                </span>
              )}
            </span>
            {notice && (
              <span
                role="status"
                title={notice}
                className={cn(
                  "ml-auto min-w-24 truncate pr-1.5 text-meta",
                  session.completed
                    ? "font-semibold text-primary-strong"
                    : "text-muted-foreground",
                )}
              >
                {exceeded && !session.completed
                  ? "대기 수량보다 많아 연결할 수 없습니다."
                  : notice}
              </span>
            )}
          </span>
        }
        actions={
          <Button
            type="button"
            aria-describedby={
              confirmDescription ? confirmDescriptionId : undefined
            }
            disabled={pending || session.directBusy || !session.valid}
            onClick={session.confirmSelection}
          >
            {pending ? "연결 중…" : "연결 확정"}
          </Button>
        }
      />
      {confirmDescription && (
        <span id={confirmDescriptionId} className="sr-only">
          {confirmDescription}
        </span>
      )}
    </>
  );
}
