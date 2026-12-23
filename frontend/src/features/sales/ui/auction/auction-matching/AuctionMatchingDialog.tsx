import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useMobileLayout } from "@/shared/lib/useMobileLayout";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/shared/ui/primitives/dialog";
import type { AuctionResultFormPayload } from "../../../api/types";
import {
  collectedAuctionReviewOptions,
  primaryReviewLotId,
} from "../collectedAuctionReviewQueries";
import {
  matchingEntryOptions,
  shipmentKey,
  type FocusedItem,
} from "./auctionMatchingQueries";
import { lotCandidateColors, toolButton } from "./matchingPaneStyles";
import { MatchingWorkspace } from "./MatchingWorkspace";
import { MobileMatchingWorkspace } from "../../mobile/MobileMatchingWorkspace";

export function AuctionMatchingDialog({
  entry,
  preferredLotId: requestedLotId,
  onClose,
  onRestoreFocus,
  onManualResult,
  loading,
}: {
  entry: FocusedItem;
  preferredLotId?: number;
  onClose: () => void;
  onRestoreFocus: () => void;
  onManualResult: (
    lotId: number,
    data: AuctionResultFormPayload,
  ) => Promise<void>;
  loading: boolean;
}) {
  const { data: context, error } = useQuery(matchingEntryOptions(entry));
  // Opened from a result card, the lot is not known yet: read it from the same review
  // the result detail uses, so both entries start at the recommended lot.
  const needsReview = entry.type === "result" && requestedLotId == null;
  const review = useQuery({
    ...collectedAuctionReviewOptions(needsReview ? entry.id : undefined),
    enabled: needsReview,
  });
  const preferredLotId =
    requestedLotId ?? (review.data && primaryReviewLotId(review.data));
  const hasPreferredLot = entry.type === "result" && preferredLotId != null;
  const preferredEntry = useQuery({
    ...matchingEntryOptions({ type: "lot", id: preferredLotId ?? 0 }),
    enabled: hasPreferredLot,
  });
  const waitingForLot =
    (needsReview && review.isPending) ||
    (hasPreferredLot && preferredEntry.isPending);
  const lot = preferredEntry.data;
  const preferredShipment =
    hasPreferredLot &&
    lot?.lotId === preferredLotId &&
    lot?.marketId === context?.marketId &&
    lot?.date &&
    lot.groupKey
      ? { id: preferredLotId, key: shipmentKey(lot.date, lot.groupKey) }
      : undefined;
  const [saving, setSaving] = useState(false);
  const mobile = useMobileLayout();
  const ready =
    context?.date != null &&
    context.marketId != null &&
    !waitingForLot &&
    mobile != null;
  const status = (
    <div
      className={
        mobile ? "p-4 text-sm" : "rounded-md border border-border p-4 text-sm"
      }
    >
      {error ? (
        <p role="alert">{error.message}</p>
      ) : (
        <p role="status">매칭할 자료를 불러오는 중입니다.</p>
      )}
    </div>
  );

  if (mobile)
    return (
      <Dialog
        open
        onOpenChange={(open) => {
          if (!open && !saving) onClose();
        }}
      >
        <DialogContent
          showCloseButton={false}
          overlayClassName="bg-transparent"
          className="top-0 left-0 flex h-dvh w-full max-w-none translate-x-0 translate-y-0 flex-col bg-background text-foreground shadow-none"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            onRestoreFocus();
          }}
        >
          <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border bg-white pr-2 pl-4">
            <DialogTitle className="min-w-0 flex-1 truncate text-base font-bold">
              경매 결과 매칭{" "}
              <span className="text-sm font-medium text-muted-foreground">
                {context?.market}
              </span>
            </DialogTitle>
            <DialogDescription className="sr-only">
              출하 품목을 고른 뒤 경매 결과를 골라 연결합니다.
            </DialogDescription>
            <button
              type="button"
              className="h-11 rounded-md border border-input bg-white px-3.5 text-sm disabled:opacity-50"
              disabled={saving}
              onClick={onClose}
            >
              닫기
            </button>
          </header>
          {ready && context.date && context.marketId != null ? (
            <MobileMatchingWorkspace
              marketId={context.marketId}
              market={context.market ?? ""}
              initialDate={context.date}
              initialGroup={context.groupKey ?? ""}
              initialFocus={entry}
              preferredShipment={preferredShipment}
              maxSelections={context.maxSelections ?? 50}
              onSavingChange={setSaving}
            />
          ) : (
            status
          )}
        </DialogContent>
      </Dialog>
    );

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="grid h-[min(870px,calc(100dvh-1.25rem))] max-w-[1140px] grid-rows-[auto_minmax(0,1fr)_auto] gap-2.5 rounded-xl border border-border bg-white p-3.5 text-foreground"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onRestoreFocus();
        }}
        onPointerDownOutside={(event) => event.preventDefault()}
      >
        <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 border-b border-[#e7ebe5] px-1 pb-2 min-[721px]:grid-cols-[minmax(0,1fr)_auto_auto]">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-1">
            <DialogTitle className="shrink-0 text-lg font-bold">
              경매 결과 매칭
            </DialogTitle>
            <DialogDescription className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs text-[#5c6960] tabular-nums">
              {context?.market ?? "출하 및 경매 결과를 조회합니다."}
            </DialogDescription>
          </div>
          {context && !waitingForLot && (
            <div
              role="group"
              aria-label="매칭 표시 범례"
              className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#5c6960] max-[720px]:col-span-2 max-[720px]:row-start-2"
            >
              <span className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="w-5 border-t-2 border-primary"
                />
                기존 연결
              </span>
              <span className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="w-5 border-t-2 border-dashed border-[#3d6f91]"
                />
                선택 중
              </span>
              {Object.entries(lotCandidateColors).map(
                ([label, { background, swatchBorder }]) => (
                  <span key={label} className="flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className={`h-3 w-5 rounded-sm border ${background} ${swatchBorder}`}
                    />
                    {label} 품목
                  </span>
                ),
              )}
            </div>
          )}
          <button
            type="button"
            className={`${toolButton} col-start-2 row-start-1 min-[721px]:col-start-3`}
            disabled={saving}
            onClick={onClose}
          >
            닫기
          </button>
        </header>
        {ready && context.date && context.marketId != null ? (
          <MatchingWorkspace
            marketId={context.marketId}
            market={context.market ?? ""}
            initialDate={context.date}
            initialGroup={context.groupKey ?? ""}
            initialFocus={entry}
            preferredShipment={preferredShipment}
            maxSelections={context.maxSelections ?? 50}
            loading={loading}
            onManualResult={onManualResult}
            onSavingChange={setSaving}
          />
        ) : (
          status
        )}
      </DialogContent>
    </Dialog>
  );
}
