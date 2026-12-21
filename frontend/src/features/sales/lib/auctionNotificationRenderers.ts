import type { Route } from "next";
import type { NotificationRenderers } from "@/features/notifications";
import { salesHref } from "@/shared/config/routes";
import { auctionNotificationWording as wording } from "./auctionNotificationWording";

/** Auction notifications open the auction screens with the filter that lists their items. */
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
  },
  AUCTION_ROUND_FAILURE_INFERRED: {
    ...wording.AUCTION_ROUND_FAILURE_INFERRED,
    open: () => salesHref("auction", { waitingOnly: "true" }) as Route,
  },
  AUCTION_WINDOW_EXPIRED: {
    ...wording.AUCTION_WINDOW_EXPIRED,
    open: () => salesHref("auction", { reviewOnly: "true" }) as Route,
  },
} satisfies NotificationRenderers<keyof typeof wording>;
