import type { Route } from "next";
import type { NotificationRenderers } from "@/features/notifications";
import { salesHref } from "@/shared/config/routes";
import { auctionResultGroupKey } from "./auctionResultGroupKey";
import { auctionNotificationWording as wording } from "./auctionNotificationWording";

/** Lot of a `<lotId>:<itemId>` target, which the auction screen opens by itself. */
function lotHref(ref: string) {
  const lotId = Number(ref.slice(0, ref.indexOf(":")));
  return (
    Number.isSafeInteger(lotId) && lotId > 0
      ? salesHref("auction", { lotId })
      : salesHref("auction")
  ) as Route;
}

/**
 * Auction notifications open the item they point at; with several, the auction screens with the
 * filter that lists them.
 */
export const auctionNotificationRenderers = {
  AUCTION_RESULT_ARRIVED: {
    ...wording.AUCTION_RESULT_ARRIVED,
    open: ({ attributes }) => {
      const date = attributes.auctionDate;
      return salesHref("auction-results", {
        auctionHouseId: attributes.auctionHouseId,
        ...(date ? { from: date, to: date } : {}),
      }) as Route;
    },
    // `<houseId>:<date|none>`: the results screen opens that group directly.
    openTarget: ({ ref }) => {
      const [house, date] = ref.split(":");
      return salesHref("auction-results", {
        group: auctionResultGroupKey({
          auctionDate: date && date !== "none" ? date : null,
          auctionHouseId: Number(house) || null,
        }),
      }) as Route;
    },
  },
  AUCTION_ROUND_FAILURE_INFERRED: {
    ...wording.AUCTION_ROUND_FAILURE_INFERRED,
    open: () => salesHref("auction", { waitingOnly: "true" }) as Route,
    openTarget: ({ ref }) => lotHref(ref),
  },
  AUCTION_WINDOW_EXPIRED: {
    ...wording.AUCTION_WINDOW_EXPIRED,
    open: () => salesHref("auction", { reviewOnly: "true" }) as Route,
    openTarget: ({ ref }) => lotHref(ref),
  },
} satisfies NotificationRenderers<keyof typeof wording>;
