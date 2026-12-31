import { useQuery } from "@tanstack/react-query";
import type { AuctionLotSources } from "../../api/types";
import { sheetsOf, type AuctionSheetRef } from "../../lib/auctionSheet";
import { useSalesSlipPhoto } from "../slips/SalesSlipPhotoPreview";
import { auctionLotSourcesQueryOptions } from "../../model/salesQueryOptions";

/** A timeline row of a lot: its shipment, or one auction by attempt id. */
export type AuctionTimelineRow = "slip" | number;

export type AttemptPapers = {
  sheets: AuctionSheetRef[];
  lines: NonNullable<
    NonNullable<AuctionLotSources["attempts"]>[number]["lines"]
  >;
};

/** The photos a lot's timeline rows can open. Rows without one are missing here. */
export function useAuctionLotPapers(lotId: number | null) {
  const { data } = useQuery({
    ...auctionLotSourcesQueryOptions(lotId ?? 0),
    enabled: lotId != null,
  });
  const slipId = data?.slipId ?? null;
  const { hasPhoto } = useSalesSlipPhoto(slipId, false);
  const attempts = new Map<number, AttemptPapers>();
  for (const { attemptId, sheets = [], lines = [] } of data?.attempts ?? []) {
    if (attemptId == null) continue;
    attempts.set(attemptId, {
      sheets: sheetsOf(
        sheets.map((sheet) => ({ resultId: sheet.resultId, sheet })),
      ),
      lines,
    });
  }
  return {
    slipId,
    slipPhoto: hasPhoto,
    auctionHouseId: data?.auctionHouseId ?? null,
    attempts,
  };
}
