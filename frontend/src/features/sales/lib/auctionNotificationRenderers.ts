import type { Route } from "next";
import type {
  NotificationRenderers,
  NotificationTargetColumn,
} from "@/features/notifications";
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

const LOT_COLUMNS: NotificationTargetColumn[] = [
  { label: "경매장", value: (facts) => facts.auctionHouseName },
  {
    label: "출하일",
    showFrom: "medium",
    value: (facts) => shortDate(facts.shipmentDate),
  },
];

const SHIPPED_POTS: NotificationTargetColumn = {
  label: "출하 수량",
  align: "right",
  value: (facts) => pots(facts.quantity),
};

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
    openLabel: "경매 결과 보기",
    summarize: ({ counts, attributes }) => ({
      figures: [
        { label: "결과", value: counts.results ?? 0, unit: "건" },
        // Older notifications have no auto-match counts.
        ...(counts.matched == null
          ? []
          : [{ label: "자동 연결", value: counts.matched, unit: "건" }]),
        ...(counts.review == null
          ? []
          : [
              {
                label: "검토 필요",
                value: counts.review,
                unit: "건",
                leftToDo: true,
              },
            ]),
      ],
      fields: [
        { label: "경매장", value: attributes.auctionHouseName },
        { label: "경매일", value: shortDate(attributes.auctionDate) },
      ],
      note: "알림을 받았을 때의 건수입니다. 지금 상태는 경매 결과에서 확인합니다.",
    }),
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
    openLabel: "출하 품목 보기",
    targetName: "출하 품목",
    targetColumns: [
      ...LOT_COLUMNS,
      { ...SHIPPED_POTS, showFrom: "wide" },
      {
        label: "유찰 추정",
        value: (facts) =>
          present([
            shortDate(facts.auctionDate),
            pots(facts.failedQuantity),
          ]).join(" · ") || undefined,
      },
    ],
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
    openLabel: "출하 품목 보기",
    targetName: "출하 품목",
    targetColumns: [
      ...LOT_COLUMNS,
      SHIPPED_POTS,
      {
        label: "기간 종료일",
        value: (facts) => shortDate(facts.windowEndDate),
      },
    ],
    openTarget: ({ ref }) => lotHref(ref),
    describeTarget: ({ ref, facts }) =>
      lotText(ref, facts, [
        facts.windowEndDate && `${shortDate(facts.windowEndDate)} 기간 종료`,
      ]),
  },
} satisfies NotificationRenderers<keyof typeof wording>;
