import type {
  NotificationItem,
  NotificationSeverity,
  NotificationType,
} from "../model/types";

export type NotificationTone = "critical" | "warning" | "info";

/** Screen a notification opens; it shows the current state, not the state at notification time. */
export type NotificationTarget =
  | {
      kind: "sales";
      tab: "auction" | "auction-results";
      params: Record<string, string>;
    }
  | { kind: "settings"; tab: "auction-matching" };

export type NotificationView = {
  title: string;
  detail: string;
  tone: NotificationTone;
  target: NotificationTarget | null;
};

const SEVERITY_TONE = {
  CRITICAL: "critical",
  WARNING: "warning",
  INFO: "info",
} as const satisfies Record<NotificationSeverity, NotificationTone>;

type Describe = (item: NotificationItem) => Omit<NotificationView, "tone">;

const DESCRIBE: Record<NotificationType, Describe> = {
  AUCTION_RESULT_ARRIVED: (item) => {
    const house = item.attributes.auctionHouseName ?? "경매장";
    const date = item.attributes.auctionDate;
    const params: Record<string, string> = {};
    if (item.attributes.auctionHouseId)
      params.auctionHouseId = item.attributes.auctionHouseId;
    if (date) Object.assign(params, { from: date, to: date });
    return {
      title: "경매 결과 도착",
      detail: `${house}${date ? ` · ${date.slice(5)} 경매` : ""} ${count(item, "results")}건`,
      target: { kind: "sales", tab: "auction-results", params },
    };
  },
  FAX_RESULT_HELD: () => ({
    title: "경매장을 알 수 없는 팩스",
    detail: "발신 번호를 경매장에 등록하면 결과가 저장됩니다.",
    target: { kind: "settings", tab: "auction-matching" },
  }),
  AUCTION_ROUND_FAILURE_INFERRED: (item) => ({
    title: "유찰 추정 기록",
    detail: `출하 품목 ${count(item, "lots")}건 · 경매 관리에서 확인`,
    target: { kind: "sales", tab: "auction", params: { waitingOnly: "true" } },
  }),
  AUCTION_WINDOW_EXPIRED: (item) => ({
    title: "경매 기간 만료",
    detail: `출하 품목 ${count(item, "lots")}건 · 반환 여부 검토 필요`,
    target: { kind: "sales", tab: "auction", params: { reviewOnly: "true" } },
  }),
};

/**
 * Display text and target for a notification. Unknown types (a newer server) still show,
 * without a target.
 */
export function describeNotification(item: NotificationItem): NotificationView {
  const describe = DESCRIBE[item.type] as Describe | undefined;
  const view = describe
    ? describe(item)
    : { title: "새 알림", detail: "", target: null };
  return { ...view, tone: SEVERITY_TONE[item.severity] ?? "info" };
}

function count(item: NotificationItem, key: string) {
  return (item.counts[key] ?? 0).toLocaleString("ko-KR");
}

/**
 * "12-20 14:30" in the farm time zone. The server sends UTC date-times without an offset.
 */
export function formatOccurredAt(utcDateTime: string, timeZone: string) {
  const date = new Date(
    /[zZ]|[+-]\d\d:\d\d$/.test(utcDateTime) ? utcDateTime : `${utcDateTime}Z`,
  );
  if (Number.isNaN(date.getTime())) return "";
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone,
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  return `${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
}

/** Badge text: hides zero and caps large counts. */
export function badgeLabel(unreadCount: number) {
  if (unreadCount <= 0) return null;
  return unreadCount > 99 ? "99+" : String(unreadCount);
}
