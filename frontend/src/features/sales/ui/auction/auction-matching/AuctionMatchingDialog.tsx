import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useMobileLayout } from "@/shared/lib/useMobileLayout";
import {
  DialogFootBar,
  DialogTitleBar,
  DialogWindow,
} from "@/shared/ui/DialogFrame";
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
import { AuctionHouseSelect, type AuctionHouse } from "./AuctionHouseSelect";
import { MatchingWorkspace } from "./MatchingWorkspace";
import { MobileMatchingWorkspace } from "../../mobile/MobileMatchingWorkspace";

const TITLE = "경매 결과 매칭";
const DESCRIPTION =
  "출하 품목 하나와 경매 결과를 골라 연결합니다. 사진 보기를 켜면 고른 항목의 전표나 결과지 사진이 오른쪽에 표시됩니다.";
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
      className={
        mobile ? "h-9 max-w-32 border-0 px-1 text-base font-semibold" : "h-8"
      }
    />
  );
  const status = (
    <div className="flex-1 p-4 text-sm">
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
            title: TITLE,
            action: houseSelect,
            back: entry.type === "result" ? "경매 결과" : "출하 품목",
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            onRestoreFocus();
          }}
        >
          <DialogTitle className="sr-only">{TITLE}</DialogTitle>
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
    <DialogWindow
      title={TITLE}
      description={DESCRIPTION}
      width="h-[calc(100dvh-2rem)] max-w-[90rem]"
      saving={saving}
      holdOpen
      returnFocus={onRestoreFocus}
      onClose={onClose}
    >
      <DialogTitleBar title={TITLE} saving={saving} />
      <DialogDescription className="sr-only">{DESCRIPTION}</DialogDescription>
      <div className="flex h-12 shrink-0 items-center gap-4 border-b border-border px-4 whitespace-nowrap">
        {houseSelect}
        <label className="flex h-8 cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-4 accent-primary"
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
        <div
          role="group"
          aria-label="매칭 표시 범례"
          className="ml-auto flex gap-4 text-meta text-label"
        >
          <span className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="w-6 border-t-2 border-primary"
            />
            연결됨
          </span>
          <span className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="w-6 border-t-2 border-dashed border-[#3d6f91]"
            />
            연결할 것
          </span>
        </div>
      </div>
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
        <>
          {status}
          <DialogFootBar closeLabel="닫기" />
        </>
      )}
    </DialogWindow>
  );
}
