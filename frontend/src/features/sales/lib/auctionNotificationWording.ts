// Imports nothing at run time on purpose: the service worker build copies this file
// (frontend/pwa/notification-wording.json), so phone notifications read the same text.
import type { NotificationWordings } from "@/features/notifications";

const count = (value: number | undefined) =>
  (value ?? 0).toLocaleString("ko-KR");

export const auctionNotificationWording = {
  AUCTION_RESULT_ARRIVED: {
    title: "경매 결과 도착",
    detail: ({ counts, attributes }) => {
      const house = attributes.auctionHouseName ?? "경매장";
      const date = attributes.auctionDate;
      // Older notifications have no auto-match counts.
      const matched = counts.matched ?? 0;
      const review = counts.review ?? 0;
      return [
        `${house}${date ? ` · ${date.slice(5)} 경매` : ""} ${count(counts.results)}건`,
        matched > 0 ? `자동 연결 ${count(matched)}건` : null,
        review > 0 ? `검토 필요 ${count(review)}건` : null,
      ]
        .filter(Boolean)
        .join(" · ");
    },
  },
  AUCTION_ROUND_FAILURE_INFERRED: {
    title: "유찰 추정 기록",
    detail: ({ counts }) =>
      `출하 품목 ${count(counts.lots)}건 · 경매 관리에서 확인`,
  },
  AUCTION_WINDOW_EXPIRED: {
    title: "경매 기간 만료",
    detail: ({ counts }) =>
      `출하 품목 ${count(counts.lots)}건 · 반환 여부 검토 필요`,
  },
} satisfies NotificationWordings<
  | "AUCTION_RESULT_ARRIVED"
  | "AUCTION_ROUND_FAILURE_INFERRED"
  | "AUCTION_WINDOW_EXPIRED"
>;
