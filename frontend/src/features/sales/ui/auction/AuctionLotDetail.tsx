import {
  Fragment,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { AuctionLot } from "@/entities/farm/types";
import type { AuctionResultFormPayload } from "../../api/types";
import {
  confirmAuctionFailure,
  dismissAuctionFailure,
} from "../../api/salesApi";
import { formatShortDate } from "@/shared/lib/dateFormat";
import { salesQueryKeys } from "../../model/salesQueryKeys";
import { auctionFollowUpQueryOptions } from "../../model/salesQueryOptions";
import {
  auctionAttemptStatusLabel,
  followUpLabels,
} from "../../lib/auctionDisplay";
import {
  DetailCard,
  DetailActionButton,
  DetailEmpty,
  DetailHeader,
  DetailStats,
} from "@/shared/ui/DetailCard";
import { DialogFrame, DialogList } from "@/shared/ui/DialogFrame";
import { Dialog, DialogDescription } from "@/shared/ui/primitives/dialog";
import {
  AuctionLotReviewBadge,
  AuctionLotStageBadge,
} from "@/features/sales/ui/common/SalesStatusBadge";
import { AuctionLotReviewPanel } from "./AuctionLotReviewPanel";
import { AuctionQuantityAdjustDialog } from "./AuctionQuantityAdjustDialog";
import { AuctionFollowUpPanel } from "./AuctionFollowUpPanel";
import { AuctionMatchingDialog } from "./auction-matching/AuctionMatchingDialog";
import { Button } from "@/shared/ui/primitives/button";
import { SheetContent } from "@/shared/ui/primitives/sheet";
import { cn } from "@/shared/lib/cn";
import { useMobileLayout } from "@/shared/lib/useMobileLayout";
import {
  useAuctionLotPapers,
  type AuctionTimelineRow,
} from "./useAuctionLotPapers";

type InferredFailure = {
  lotId: number;
  lineId: number;
  auctionDate: string;
  quantity: number;
  confirmAllowed: boolean;
  cancelAllowed: boolean;
};

type FailureTarget = Pick<InferredFailure, "lotId" | "lineId">;

/** 열린 유찰 확인 대상은 ID만 보관하고, 표시 값은 항상 최신 lot 응답에서 읽는다. */
function findInferredFailure(
  lot: AuctionLot,
  target: FailureTarget | null,
): InferredFailure | null {
  if (target?.lotId !== lot.id) return null;
  for (const attempt of lot.attempts) {
    const line = attempt.resultLines.find(({ id }) => id === target.lineId);
    if (!line) continue;
    const confirmAllowed = line.failureConfirmationAllowed === true;
    const cancelAllowed = line.failureDismissalAllowed === true;
    if (!confirmAllowed && !cancelAllowed) return null;
    return {
      lotId: lot.id,
      lineId: line.id,
      auctionDate: attempt.auctionDate,
      quantity: line.quantity,
      confirmAllowed,
      cancelAllowed,
    };
  }
  return null;
}

/** The first result line the server lets the person confirm or cancel as a failure. */
function firstDecidableFailure(lot: AuctionLot) {
  for (const attempt of lot.attempts)
    for (const line of attempt.resultLines)
      if (line.failureConfirmationAllowed || line.failureDismissalAllowed)
        return {
          lineId: line.id,
          auctionDate: attempt.auctionDate,
          quantity: line.quantity,
        };
  return null;
}

type FailureDecision = {
  failure: InferredFailure;
  action: "confirm" | "cancel";
};

export function AuctionLotDetail({
  lot,
  loading,
  onAddResult,
  arrivalPage,
  onAdjust,
  openRow,
  onOpenRow,
}: {
  lot: AuctionLot | null;
  loading: boolean;
  /** The timeline row whose photo is open. */
  openRow?: AuctionTimelineRow;
  onOpenRow: (row: AuctionTimelineRow, button: HTMLButtonElement) => void;
  onAddResult: (
    lotId: number,
    payload: AuctionResultFormPayload,
  ) => Promise<void>;
  arrivalPage: number;
  onAdjust: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const [showMatching, setShowMatching] = useState(false);
  const matchingTrigger = useRef<HTMLButtonElement>(null);
  const [showQuantityAdjustment, setShowQuantityAdjustment] = useState(false);
  const [failureTarget, setFailureTarget] = useState<FailureTarget | null>(
    null,
  );
  const failureTrigger = useRef<HTMLButtonElement>(null);
  const timelineHeading = useRef<HTMLHeadingElement>(null);
  const mobileLayout = useMobileLayout();
  function focusFailureTrigger() {
    const trigger = failureTrigger.current;
    (trigger?.isConnected ? trigger : timelineHeading.current)?.focus();
  }
  const papers = useAuctionLotPapers(lot?.id ?? null);
  const client = useQueryClient();
  const confirmation = useMutation({
    mutationFn: ({
      action,
      failure: { lotId, lineId, quantity },
    }: FailureDecision) =>
      action === "confirm"
        ? confirmAuctionFailure(lotId, lineId, { quantity })
        : dismissAuctionFailure(lotId, lineId, { quantity }),
    onSuccess: (updated) => {
      setFailureTarget(null);
      client.setQueryData(salesQueryKeys.auction.lot(updated.id), updated);
      void client.invalidateQueries({ queryKey: salesQueryKeys.auction.all });
      void client.invalidateQueries({
        queryKey: salesQueryKeys.collectedResults.reviews,
      });
      void client.invalidateQueries({
        queryKey: salesQueryKeys.collectedResults.matchPreview,
      });
    },
    onError: (_, request) => {
      void client.invalidateQueries({
        queryKey: salesQueryKeys.auction.lot(request.failure.lotId),
      });
    },
  });

  if (!lot) {
    return <DetailEmpty>조회할 출하 품목을 선택하세요.</DetailEmpty>;
  }

  const currentLot = lot;
  const failure = findInferredFailure(currentLot, failureTarget);
  const pendingFailure = firstDecidableFailure(currentLot);
  const canAdjustQuantity =
    currentLot.availableActions.includes("ADJUST_QUANTITY");
  // Nothing went unsold, so no auction in the timeline can carry the decision.
  const remainderWithoutFailure = currentLot.followUpAttemptId == null;
  const decideInReview =
    remainderWithoutFailure &&
    currentLot.availableActions.includes("DECIDE_FOLLOW_UP") &&
    currentLot.openReviews.some(
      ({ reviewType }) => reviewType === "WINDOW_EXPIRED",
    );
  const soldResultLines = currentLot.attempts
    .flatMap((attempt) => attempt.resultLines)
    .filter((line) => line.amount > 0);
  const soldAmount = soldResultLines.reduce(
    (sum, line) => sum + line.amount,
    0,
  );
  const soldQuantity = soldResultLines.reduce(
    (sum, line) => sum + line.quantity,
    0,
  );
  const averageUnitPrice =
    soldQuantity > 0 ? Math.round(soldAmount / soldQuantity) : 0;

  return (
    <>
      <DetailCard>
        <DetailHeader
          meta={[
            `출하 품목 #${currentLot.id}`,
            currentLot.auctionMarket,
            formatShortDate(currentLot.shipmentDate),
          ]}
          title={currentLot.varietyName}
          status={
            <span className="inline-flex items-center gap-1">
              <AuctionLotStageBadge stage={currentLot.stage} />
              <AuctionLotReviewBadge count={currentLot.openReviews.length} />
            </span>
          }
          summary={<AuctionLotStats lot={currentLot} />}
          phoneBar={0}
          primaryAction={
            <DetailActionButton
              tone="primary"
              onClick={(event) => {
                matchingTrigger.current = event.currentTarget;
                setShowMatching(true);
              }}
            >
              경매 결과 매칭
            </DetailActionButton>
          }
          actions={
            <DetailActionButton
              disabled={loading || !canAdjustQuantity}
              onClick={() => setShowQuantityAdjustment(true)}
            >
              수량 보정
            </DetailActionButton>
          }
        />

        <AuctionFollowUpPanel lot={currentLot} arrivalPage={arrivalPage}>
          {({ openDecision, openReturn, decisionBlocked, selectedMethod }) => (
            <>
              <AuctionLotReviewPanel
                lot={currentLot}
                decisionBlocked={decisionBlocked}
                onDecideRemainder={decideInReview ? openDecision : undefined}
              />

              {pendingFailure ? (
                // Phones open this lot from a notification; the line to confirm sits far down the
                // timeline, so the choice is offered first.
                <div className="flex items-center gap-3 bg-warning-soft px-3 py-2.5 lg:hidden">
                  <p className="min-w-0 flex-1 text-sm">
                    <span className="font-semibold">
                      {formatShortDate(pendingFailure.auctionDate)} 경매
                    </span>
                    의 유찰 추정 {pendingFailure.quantity.toLocaleString()}분을
                    확인해 주세요.
                  </p>
                  <Button
                    type="button"
                    size="lg"
                    className="shrink-0 px-4"
                    onClick={(event) => {
                      failureTrigger.current = event.currentTarget;
                      confirmation.reset();
                      setFailureTarget({
                        lotId: currentLot.id,
                        lineId: pendingFailure.lineId,
                      });
                    }}
                  >
                    유찰 확인
                  </Button>
                </div>
              ) : null}

              <div className="lg:px-(--pane-x) lg:py-2.5">
                <div>
                  <h3
                    ref={timelineHeading}
                    tabIndex={-1}
                    className="text-sm font-semibold max-lg:border-b max-lg:border-border-subtle max-lg:px-3 max-lg:py-3 max-lg:text-base lg:mb-1"
                  >
                    경매 진행 타임라인
                  </h3>
                  <ol className="lg:-mr-2.5 lg:ml-1 lg:border-l lg:border-input lg:pl-2.5">
                    <TimelineItem
                      date={currentLot.shipmentDate}
                      title={`출하 ${currentLot.shippedQuantity.toLocaleString()}분`}
                      summary={[
                        papers.slipId == null ? null : `전표 #${papers.slipId}`,
                        currentLot.boxes == null
                          ? "상자 수 미지정"
                          : `${currentLot.boxes.toLocaleString()}상자`,
                        currentLot.shipmentGrade || "등급 미지정",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                      photo={
                        papers.slipPhoto
                          ? {
                              open: openRow === "slip",
                              onToggle: (button) => onOpenRow("slip", button),
                            }
                          : undefined
                      }
                    />
                    {currentLot.attempts.map((attempt) => {
                      const inferredReturn =
                        attempt.attemptStatus === "RETURN_INFERRED";
                      const sold = attempt.resultLines.filter(
                        (line) => line.amount > 0,
                      );
                      const unsold = attempt.resultLines.filter(
                        (line) => line.amount <= 0,
                      );
                      const source = papers.attempts.get(attempt.id);
                      const auctionNumbers = new Map(
                        source?.lines.map((line) => [
                          line.lineId,
                          line.auctionNumber,
                        ]),
                      );
                      const unsoldLines = unsold.map((line) => (
                        <span
                          key={line.id}
                          className="block font-semibold text-warning"
                        >
                          {line.quantity.toLocaleString()}분 ·{" "}
                          {inferredReturn
                            ? "반환"
                            : line.inferredFailure &&
                                line.inferredFailureConfirmedAt == null
                              ? "유찰 추정"
                              : "유찰"}
                        </span>
                      ));
                      const decidable = attempt.resultLines.filter(
                        (line) =>
                          line.failureConfirmationAllowed ||
                          line.failureDismissalAllowed,
                      );
                      const followUp =
                        currentLot.followUpAttemptId === attempt.id;

                      return (
                        <TimelineItem
                          key={attempt.id}
                          date={attempt.auctionDate}
                          alert={inferredReturn}
                          title={
                            inferredReturn
                              ? "반환 추정"
                              : `${attempt.attemptNo}차 ${auctionAttemptStatusLabel(attempt.attemptStatus)}`
                          }
                          summary={
                            sold.length > 0 ? (
                              <strong className="font-semibold text-foreground">
                                {sold
                                  .reduce((sum, line) => sum + line.quantity, 0)
                                  .toLocaleString()}
                                분 낙찰
                              </strong>
                            ) : unsold.length > 0 ? (
                              unsoldLines
                            ) : (
                              attempt.failedReason || "결과 없음"
                            )
                          }
                          photo={
                            source?.sheets.length
                              ? {
                                  open: openRow === attempt.id,
                                  onToggle: (button) =>
                                    onOpenRow(attempt.id, button),
                                }
                              : undefined
                          }
                          actions={
                            decidable.length > 0 || followUp ? (
                              <>
                                {decidable.map((line) => (
                                  <Button
                                    key={line.id}
                                    type="button"
                                    variant="outline"
                                    className="max-lg:h-11 max-lg:px-3.5 max-lg:text-[0.9375rem]"
                                    onClick={(event) => {
                                      failureTrigger.current =
                                        event.currentTarget;
                                      confirmation.reset();
                                      setFailureTarget({
                                        lotId: currentLot.id,
                                        lineId: line.id,
                                      });
                                    }}
                                  >
                                    유찰 확인
                                  </Button>
                                ))}
                                {followUp && (
                                  <>
                                    {selectedMethod === "FARM_RETURN" ? (
                                      <Button
                                        type="button"
                                        variant="outline"
                                        className="max-lg:h-11 max-lg:px-3.5 max-lg:text-[0.9375rem]"
                                        onClick={openReturn}
                                      >
                                        농장 반환
                                      </Button>
                                    ) : selectedMethod ? (
                                      <span className="text-sm text-foreground-subtle">
                                        {followUpLabels[selectedMethod]}
                                      </span>
                                    ) : null}
                                    <Button
                                      type="button"
                                      variant="outline"
                                      className="max-lg:h-11 max-lg:px-3.5 max-lg:text-[0.9375rem]"
                                      disabled={decisionBlocked}
                                      onClick={openDecision}
                                    >
                                      유찰 처리
                                    </Button>
                                  </>
                                )}
                              </>
                            ) : null
                          }
                        >
                          {sold.length > 0 && (
                            <>
                              <span className="grid grid-cols-[minmax(0,1fr)_repeat(3,auto)] gap-x-4 gap-y-1 tabular-nums">
                                {sold.map((line) => (
                                  <Fragment key={line.id}>
                                    <span className="truncate text-muted-foreground">
                                      {auctionNumbers.get(line.id) ??
                                        "번호 없음"}
                                    </span>
                                    <span className="text-right">
                                      {line.quantity.toLocaleString()}분
                                    </span>
                                    <span className="text-right">
                                      {line.unitPrice.toLocaleString()}원
                                    </span>
                                    <span className="text-right font-semibold text-foreground">
                                      {line.amount.toLocaleString()}원
                                    </span>
                                  </Fragment>
                                ))}
                              </span>
                              {unsoldLines}
                            </>
                          )}
                        </TimelineItem>
                      );
                    })}
                    {remainderWithoutFailure &&
                    selectedMethod &&
                    (selectedMethod === "FARM_RETURN" ||
                      currentLot.waitingQuantity > 0) ? (
                      <TimelineItem
                        title={`잔량 처리 · ${followUpLabels[selectedMethod]}`}
                        summary={`남은 수량 ${currentLot.waitingQuantity.toLocaleString()}분`}
                        actions={
                          <>
                            {selectedMethod === "FARM_RETURN" ? (
                              <Button
                                type="button"
                                variant="outline"
                                className="max-lg:h-11 max-lg:px-3.5 max-lg:text-[0.9375rem]"
                                onClick={openReturn}
                              >
                                농장 반환
                              </Button>
                            ) : null}
                            {decideInReview ? null : (
                              <Button
                                type="button"
                                variant="outline"
                                className="max-lg:h-11 max-lg:px-3.5 max-lg:text-[0.9375rem]"
                                disabled={decisionBlocked}
                                onClick={openDecision}
                              >
                                잔량 처리
                              </Button>
                            )}
                          </>
                        }
                      />
                    ) : null}
                    {/* TODO: 내부 상태·수량 변경 이력의 표시 방식은 보류. 저장된 이력은 유지한다. */}
                  </ol>
                  {mobileLayout ? (
                    <div className="border-b border-border-strong">
                      <DetailStats
                        items={[
                          {
                            label: "낙찰금액",
                            value: soldAmount.toLocaleString(),
                            unit: "원",
                          },
                          {
                            label: "평균 단가",
                            value: averageUnitPrice.toLocaleString(),
                            unit: "원",
                          },
                        ]}
                      />
                    </div>
                  ) : (
                    <div className="mt-3 flex justify-end gap-8 border-t border-border-subtle pt-2.5">
                      <Money label="낙찰금액" value={soldAmount} />
                      <Money label="평균 단가" value={averageUnitPrice} />
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </AuctionFollowUpPanel>
      </DetailCard>

      {failure && mobileLayout ? (
        <Dialog
          open
          saving={confirmation.isPending}
          onOpenChange={(open) => {
            if (!open) setFailureTarget(null);
          }}
        >
          {/* Phones: the two choices as large buttons, each saying what it does. */}
          <SheetContent
            title="유찰 확인"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              focusFailureTrigger();
            }}
          >
            <DialogDescription className="text-sm text-foreground-subtle">
              {formatShortDate(failure.auctionDate)} 경매의 유찰 추정{" "}
              {failure.quantity.toLocaleString()}분을 확인해 주세요.
            </DialogDescription>
            {failure.confirmAllowed && (
              <button
                type="button"
                disabled={confirmation.isPending}
                className="rounded-md bg-primary px-4 py-3.5 text-left text-white disabled:opacity-50"
                onClick={() =>
                  confirmation.mutate({ failure, action: "confirm" })
                }
              >
                <span className="block text-base font-bold">
                  {confirmation.isPending &&
                  confirmation.variables?.action === "confirm"
                    ? "확인 중…"
                    : "실제 유찰로 확인"}
                </span>
                <span className="mt-0.5 block text-sm text-success-soft">
                  이 수량이 실제로 유찰된 것으로 고정합니다.
                </span>
              </button>
            )}
            {failure.cancelAllowed && (
              <button
                type="button"
                disabled={confirmation.isPending}
                className="rounded-md border border-destructive-border bg-white px-4 py-3.5 text-left disabled:opacity-50"
                onClick={() =>
                  confirmation.mutate({ failure, action: "cancel" })
                }
              >
                <span className="block text-base font-bold text-destructive">
                  {confirmation.isPending &&
                  confirmation.variables?.action === "cancel"
                    ? "취소 중…"
                    : "유찰 취소"}
                </span>
                <span className="mt-0.5 block text-sm text-foreground-subtle">
                  이 경매에 내지 않았거나 유찰이 아니었다면 추정을 지웁니다.
                  회차는 경매 이력에서 빠지고 이후 회차 번호가 당겨집니다.
                </span>
              </button>
            )}
            {confirmation.error && (
              <p role="alert" className="text-sm text-destructive">
                {confirmation.error.message}
              </p>
            )}
          </SheetContent>
        </Dialog>
      ) : failure ? (
        <DialogFrame
          title="유찰 확인"
          context={`#${currentLot.id} · ${currentLot.varietyName}`}
          intro={`${formatShortDate(failure.auctionDate)} 경매의 유찰 추정 ${failure.quantity.toLocaleString()}분을 확인해 주세요.`}
          width="max-w-lg"
          saving={confirmation.isPending}
          error={confirmation.error?.message}
          closeLabel="닫기"
          actions={
            <>
              {failure.cancelAllowed && (
                <Button
                  type="button"
                  disabled={confirmation.isPending}
                  variant="destructive-outline"
                  onClick={() =>
                    confirmation.mutate({ failure, action: "cancel" })
                  }
                >
                  {confirmation.isPending &&
                  confirmation.variables?.action === "cancel"
                    ? "취소 중…"
                    : "유찰 취소"}
                </Button>
              )}
              {failure.confirmAllowed && (
                <Button
                  type="button"
                  disabled={confirmation.isPending}
                  onClick={() =>
                    confirmation.mutate({ failure, action: "confirm" })
                  }
                >
                  {confirmation.isPending &&
                  confirmation.variables?.action === "confirm"
                    ? "확인 중…"
                    : "실제 유찰로 확인"}
                </Button>
              )}
            </>
          }
          returnFocus={focusFailureTrigger}
          onClose={() => setFailureTarget(null)}
        >
          <DialogList>
            <li className="break-keep text-foreground-subtle">
              <span className="font-semibold text-foreground">
                실제 유찰로 확인
              </span>{" "}
              · 이 수량이 실제로 유찰된 것으로 고정합니다.
            </li>
            <li className="break-keep text-foreground-subtle">
              <span className="font-semibold text-foreground">유찰 취소</span> ·
              이 경매에 내지 않았거나 유찰이 아니었다면 추정을 지웁니다. 회차는
              경매 이력에서 빠지고 이후 회차 번호가 당겨집니다.
            </li>
          </DialogList>
        </DialogFrame>
      ) : null}

      {showMatching && (
        <AuctionMatchingDialog
          entry={{ type: "lot", id: currentLot.id }}
          onClose={() => setShowMatching(false)}
          onRestoreFocus={() => matchingTrigger.current?.focus()}
          // 직접 입력은 이번 버전에서 의도적으로 막아 두었다. 복구 시 사용할 제출 경로만 연결해 둔다.
          onManualResult={onAddResult}
          loading={loading}
        />
      )}

      {showQuantityAdjustment && canAdjustQuantity ? (
        <AuctionQuantityAdjustDialog
          key={currentLot.id}
          lot={currentLot}
          loading={loading}
          onClose={() => setShowQuantityAdjustment(false)}
          onSubmit={onAdjust}
        />
      ) : null}
    </>
  );
}

function AuctionLotStats({ lot }: { lot: AuctionLot }) {
  const disposedQuantity =
    useQuery(auctionFollowUpQueryOptions(lot.id)).data?.disposedQuantity ?? 0;
  return (
    <DetailStats
      items={[
        {
          label: "낙찰",
          value: lot.soldQuantity.toLocaleString(),
          unit: "분",
          sub: `/ 출하 ${lot.shippedQuantity.toLocaleString()}분`,
        },
        {
          label: "대기",
          value: lot.waitingQuantity.toLocaleString(),
          unit: "분",
          emphasis: lot.waitingQuantity > 0 ? "info" : "default",
        },
        {
          label: "반환",
          value: lot.returnedQuantity.toLocaleString(),
          unit: "분",
        },
        ...(disposedQuantity > 0
          ? [
              {
                label: followUpLabels.AUCTION_DISPOSAL,
                value: disposedQuantity.toLocaleString(),
                unit: "분",
              },
            ]
          : []),
      ]}
    />
  );
}

function Money({ label, value }: { label: string; value: number }) {
  return (
    <div className="min-w-24 text-right">
      <p className="text-meta text-muted-foreground">{label}</p>
      <p className="text-base font-semibold tabular-nums">
        {value.toLocaleString()}
        <span className="ml-0.5 text-sm font-normal">원</span>
      </p>
    </div>
  );
}

/** One line of the timeline. With a photo, the line itself is the button that shows it. */
function TimelineItem({
  date,
  title,
  summary,
  children,
  alert = false,
  photo,
  actions,
}: {
  date?: string;
  title: string;
  summary: ReactNode;
  children?: ReactNode;
  alert?: boolean;
  photo?: { open: boolean; onToggle: (button: HTMLButtonElement) => void };
  actions?: ReactNode;
}) {
  const phone = useMobileLayout() === true;
  const Chevron = photo?.open ? ChevronLeft : ChevronRight;
  // Phones: the day stands at the end of the first line and the figures go under the title.
  const content = phone ? (
    <span className="flex items-start gap-2">
      <span className="min-w-0 flex-1 text-sm text-foreground-subtle tabular-nums">
        <span className="flex items-baseline justify-between gap-2">
          <strong
            className={cn(
              "text-base font-semibold",
              alert ? "text-destructive" : "text-foreground",
            )}
          >
            {title}
          </strong>
          {date ? (
            <time
              dateTime={date}
              className="shrink-0 text-muted-foreground tabular-nums"
            >
              {formatShortDate(date)}
            </time>
          ) : null}
        </span>
        <span className="block">{summary}</span>
        {children ? <span className="mt-1 block">{children}</span> : null}
      </span>
      {photo ? (
        <ChevronRight
          aria-hidden="true"
          className="mt-0.5 size-5 shrink-0 text-muted-foreground"
          strokeWidth={1.8}
        />
      ) : null}
      {photo ? <span className="sr-only">사진 보기</span> : null}
    </span>
  ) : (
    <>
      <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm leading-5">
        <strong className="font-semibold">{title}</strong>
        {date ? (
          <time
            dateTime={date}
            className="text-meta text-muted-foreground tabular-nums"
          >
            {formatShortDate(date)}
          </time>
        ) : null}
        <span className="ml-auto flex items-center gap-1.5 text-right text-sm text-foreground-subtle tabular-nums">
          <span>{summary}</span>
          {photo ? (
            <Chevron
              aria-hidden="true"
              className={cn(
                "size-4 shrink-0",
                photo.open ? "text-foreground" : "text-muted-foreground",
              )}
            />
          ) : (
            // Keeps the figures of rows with and without a photo in one column.
            <span aria-hidden="true" className="w-4 shrink-0" />
          )}
        </span>
      </span>
      {children ? (
        <span className="mt-1 block space-y-0.5 pr-[22px] text-sm text-foreground-subtle">
          {children}
        </span>
      ) : null}
      {photo ? <span className="sr-only">사진 보기</span> : null}
    </>
  );
  const rowClass =
    "block w-full px-3 py-2.5 text-left lg:rounded-sm lg:px-2.5 lg:py-2";
  return (
    <li
      className={cn(
        "relative max-lg:border-b max-lg:border-border-subtle lg:rounded-sm lg:before:absolute lg:before:top-3.5 lg:before:-left-[15px] lg:before:size-[9px] lg:before:rounded-full",
        alert ? "before:bg-destructive" : "before:bg-muted-foreground",
        photo?.open && "bg-accent",
      )}
    >
      {photo ? (
        <button
          type="button"
          aria-pressed={photo.open}
          title="사진 보기"
          className={cn(
            rowClass,
            "focus-visible:outline-2 focus-visible:outline-primary",
            !photo.open && "hover:bg-panel",
          )}
          onClick={(event) => photo.onToggle(event.currentTarget)}
        >
          {content}
        </button>
      ) : (
        <div className={rowClass}>{content}</div>
      )}
      {actions ? (
        <div className="flex flex-wrap items-center justify-end gap-1.5 px-2.5 pb-2 max-lg:px-3 max-lg:pb-3">
          {actions}
        </div>
      ) : null}
    </li>
  );
}
