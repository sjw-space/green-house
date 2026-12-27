import type { Route } from "next";
import type { NotificationRenderers } from "@/features/notifications";
import { salesHref } from "@/shared/config/routes";
import { MOBILE_DETAIL_LINK } from "@/shared/lib/mobileDetailLink";
import { auctionResultGroupKey } from "./auctionResultGroupKey";
import { auctionNotificationWording as wording } from "./auctionNotificationWording";

/** Lot of a `<lotId>:<itemId>` target, which the auction screen opens by itself. */
function lotHref(ref: string) {
  const lotId = Number(ref.slice(0, ref.indexOf(":")));
  return (
    Number.isSafeInteger(lotId) && lotId > 0
      ? salesHref("auction", { lotId, ...MOBILE_DETAIL_LINK })
      : salesHref("auction")
  ) as Route;
}

/** "26-06-08", as the auction tables show dates. */
function shortDate(date: string | undefined) {
  return date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date.slice(2) : date;
}

function pots(quantity: string | undefined) {
  const value = Number(quantity);
  return quantity && Number.isFinite(value)
    ? `${value.toLocaleString("ko-KR")}분`
    : undefined;
}

type Part = string | undefined | false;

function present(parts: Part[]) {
  return parts.filter((part): part is string => !!part);
}

/**
 * A lot target by the lot's item and shipment (facts from the auction module); by its id once
 * the lot is gone.
 */
function lotText(ref: string, facts: Record<string, string>, extra: Part[]) {
  const item = present([facts.itemName, facts.varietyName, facts.grade]);
  const shipment = present([
    facts.auctionHouseName,
    facts.shipmentDate && `${shortDate(facts.shipmentDate)} 출하`,
    pots(facts.quantity),
  ]);
  return {
    label: item.join(" ") || `출하 품목 #${ref.slice(0, ref.indexOf(":"))}`,
    details: present([shipment.join(" "), ...extra]),
  };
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
        ...MOBILE_DETAIL_LINK,
      }) as Route;
    },
    describeTarget: ({ ref, facts }) => {
      const date = facts.auctionDate ?? ref.split(":")[1];
      return {
        label: present([
          facts.auctionHouseName ?? "경매장",
          date && date !== "none" ? `${shortDate(date)} 경매` : "경매일 없음",
        ]).join(" · "),
        details: [],
      };
    },
  },
  AUCTION_ROUND_FAILURE_INFERRED: {
    ...wording.AUCTION_ROUND_FAILURE_INFERRED,
    open: () => salesHref("auction", { waitingOnly: "true" }) as Route,
    openTarget: ({ ref }) => lotHref(ref),
    describeTarget: ({ ref, facts }) =>
      lotText(ref, facts, [
        facts.auctionDate &&
          present([
            `${shortDate(facts.auctionDate)} 유찰 추정`,
            pots(facts.failedQuantity),
          ]).join(" "),
      ]),
  },
  AUCTION_WINDOW_EXPIRED: {
    ...wording.AUCTION_WINDOW_EXPIRED,
    open: () => salesHref("auction", { reviewOnly: "true" }) as Route,
    openTarget: ({ ref }) => lotHref(ref),
    describeTarget: ({ ref, facts }) =>
      lotText(ref, facts, [
        facts.windowEndDate && `${shortDate(facts.windowEndDate)} 기간 종료`,
      ]),
  },
} satisfies NotificationRenderers<keyof typeof wording>;
