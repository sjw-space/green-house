// Self-contained on purpose: scripts/build-service-worker.mjs copies this file into public/sw.js
// so phone notifications use the same wording as the header panel. Keep it free of imports.

/** Notification types this wording covers; notificationView.ts checks it against the API. */
export type KnownNotificationType =
  | "AUCTION_RESULT_ARRIVED"
  | "FAX_RESULT_HELD"
  | "AUCTION_ROUND_FAILURE_INFERRED"
  | "AUCTION_WINDOW_EXPIRED";

export type NotificationTextInput = {
  type: string;
  counts: Record<string, number>;
  attributes: Record<string, string>;
};

export type NotificationText = { title: string; detail: string };

/** Title and one-line detail. Unknown types (a newer server) still get a generic title. */
export function notificationText(
  item: NotificationTextInput,
): NotificationText {
  const count = (key: string) =>
    (item.counts[key] ?? 0).toLocaleString("ko-KR");
  switch (item.type) {
    case "AUCTION_RESULT_ARRIVED": {
      const house = item.attributes.auctionHouseName ?? "경매장";
      const date = item.attributes.auctionDate;
      return {
        title: "경매 결과 도착",
        detail: `${house}${date ? ` · ${date.slice(5)} 경매` : ""} ${count("results")}건`,
      };
    }
    case "FAX_RESULT_HELD":
      return {
        title: "경매장을 알 수 없는 팩스",
        detail: "발신 번호를 경매장에 등록하면 결과가 저장됩니다.",
      };
    case "AUCTION_ROUND_FAILURE_INFERRED":
      return {
        title: "유찰 추정 기록",
        detail: `출하 품목 ${count("lots")}건 · 경매 관리에서 확인`,
      };
    case "AUCTION_WINDOW_EXPIRED":
      return {
        title: "경매 기간 만료",
        detail: `출하 품목 ${count("lots")}건 · 반환 여부 검토 필요`,
      };
    default:
      return { title: "새 알림", detail: "" };
  }
}
