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
import { AuctionHouseSelect, type AuctionHouse } from "./AuctionHouseSelect";
import { MatchingWorkspace } from "./MatchingWorkspace";
import { MobileMatchingWorkspace } from "../../mobile/MobileMatchingWorkspace";

const PHOTO_SHOWN_KEY = "greenhouse-matching-photo-shown";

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
  const [photoShown, setPhotoShown] = useState(
    () => window.localStorage.getItem(PHOTO_SHOWN_KEY) !== "false",
  );
  const opened: AuctionHouse | undefined =
    context?.marketId == null
      ? undefined
      : { id: context.marketId, name: context.market ?? "" };
  const [chosenHouse, setChosenHouse] = useState<AuctionHouse>();
  const house = chosenHouse ?? opened;
  // Another house has neither the lot nor the result the window was opened from.
  const start =
    house?.id === opened?.id
      ? {
          initialGroup: context?.groupKey ?? "",
          initialFocus: entry,
          preferredShipment,
        }
      : { initialGroup: "" };
  const mobile = useMobileLayout();
  const ready = context?.date != null && !waitingForLot && mobile != null;
  const houseSelect = house && opened && (
    <AuctionHouseSelect
      value={house}
      opened={opened}
      disabled={saving || waitingForLot}
      onChange={setChosenHouse}
      className={mobile ? "max-w-32 border-0 px-1 text-base" : undefined}
    />
  );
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
        saving={saving}
        onOpenChange={(open) => {
          if (!open && !saving) onClose();
        }}
      >
        <DialogContent
          showCloseButton={false}
          overlayClassName="bg-transparent"
          className="bg-background text-foreground"
          phoneScreen={{
            title: "경매 결과 매칭",
            action: houseSelect,
            back: entry.type === "result" ? "경매 결과" : "출하 품목",
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            onRestoreFocus();
          }}
        >
          <DialogTitle className="sr-only">경매 결과 매칭</DialogTitle>
          <DialogDescription className="sr-only">
            출하 품목을 고른 뒤 경매 결과를 골라 연결합니다.
          </DialogDescription>
          {ready && context.date && house ? (
            <MobileMatchingWorkspace
              key={house.id}
              {...start}
              marketId={house.id}
              initialDate={context.date}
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
        className="grid h-[min(870px,calc(100dvh-1.25rem))] max-w-[1360px] grid-rows-[auto_minmax(0,1fr)_auto] gap-2.5 rounded-xl border border-border bg-white p-3.5 text-foreground"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onRestoreFocus();
        }}
        onPointerDownOutside={(event) => event.preventDefault()}
      >
        <header className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-[#e7ebe5] px-1 pb-2">
          <DialogTitle className="shrink-0 text-lg font-bold">
            경매 결과 매칭
          </DialogTitle>
          {houseSelect}
          <label className="flex h-9 items-center gap-1.5 text-sm">
            <input
              type="checkbox"
              className="accent-primary"
              checked={photoShown}
              onChange={({ target }) => {
                setPhotoShown(target.checked);
                window.localStorage.setItem(
                  PHOTO_SHOWN_KEY,
                  String(target.checked),
                );
              }}
            />
            사진 보기
          </label>
          <DialogDescription className="sr-only">
            출하 품목 하나와 경매 결과를 골라 연결합니다. 사진 보기를 켜면 고른
            항목의 전표나 결과지 사진이 오른쪽에 표시됩니다.
          </DialogDescription>
          {context && !waitingForLot && (
            <div
              role="group"
              aria-label="매칭 표시 범례"
              className="ml-auto flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#5c6960]"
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
            className={`${toolButton} ${context && !waitingForLot ? "" : "ml-auto"}`}
            disabled={saving}
            onClick={onClose}
          >
            닫기
          </button>
        </header>
        {ready && context.date && house ? (
          <MatchingWorkspace
            key={house.id}
            {...start}
            marketId={house.id}
            initialDate={context.date}
            maxSelections={context.maxSelections ?? 50}
            photoShown={photoShown}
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
