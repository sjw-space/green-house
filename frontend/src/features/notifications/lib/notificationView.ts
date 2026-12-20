import {
  notificationText,
  type KnownNotificationType,
} from "./notificationText";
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

type Target = (item: NotificationItem) => NotificationTarget;

// Every API type needs wording in notificationText.ts and a target here.
const TARGET: Record<NotificationType & KnownNotificationType, Target> = {
  AUCTION_RESULT_ARRIVED: (item) => {
    const date = item.attributes.auctionDate;
    const params: Record<string, string> = {};
    if (item.attributes.auctionHouseId)
      params.auctionHouseId = item.attributes.auctionHouseId;
    if (date) Object.assign(params, { from: date, to: date });
    return { kind: "sales", tab: "auction-results", params };
  },
  FAX_RESULT_HELD: () => ({ kind: "settings", tab: "auction-matching" }),
  AUCTION_ROUND_FAILURE_INFERRED: () => ({
    kind: "sales",
    tab: "auction",
    params: { waitingOnly: "true" },
  }),
  AUCTION_WINDOW_EXPIRED: () => ({
    kind: "sales",
    tab: "auction",
    params: { reviewOnly: "true" },
  }),
};

// Fails to compile when the API gains a type the wording does not know, or loses one.
const SAME_TYPES: [NotificationType] extends [KnownNotificationType]
  ? [KnownNotificationType] extends [NotificationType]
    ? true
    : never
  : never = true;
void SAME_TYPES;

/**
 * Display text and target for a notification. Unknown types (a newer server) still show,
 * without a target.
 */
export function describeNotification(item: NotificationItem): NotificationView {
  const target = TARGET[
    item.type as NotificationType & KnownNotificationType
  ] as Target | undefined;
  return {
    ...notificationText(item),
    target: target ? target(item) : null,
    tone: SEVERITY_TONE[item.severity] ?? "info",
  };
}

/** Name of a notification type, for settings. */
export function notificationTypeName(type: string) {
  return notificationText({ type, counts: {}, attributes: {} }).title;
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
