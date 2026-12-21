import type { Route } from "next";
import type {
  NotificationContent,
  NotificationRenderer,
  NotificationRenderers,
} from "../model/renderers";
import type {
  NotificationItem,
  NotificationSeverity,
  NotificationType,
} from "../model/types";

export type NotificationTone = "critical" | "warning" | "info";

export type NotificationView = {
  title: string;
  detail: string;
  tone: NotificationTone;
  /** Null for types this app does not know (a newer server). */
  href: Route | null;
};

const SEVERITY_TONE = {
  CRITICAL: "critical",
  WARNING: "warning",
  INFO: "info",
} as const satisfies Record<NotificationSeverity, NotificationTone>;

/** Title of types this app does not know; the service worker template uses the same. */
export const UNKNOWN_NOTIFICATION_TITLE = "새 알림";

function rendererOf(renderers: Partial<NotificationRenderers>, type: string) {
  return Object.hasOwn(renderers, type)
    ? (renderers[type as NotificationType] as
        | NotificationRenderer<NotificationType>
        | undefined)
    : undefined;
}

/**
 * Display text and screen of a notification. Unknown types (a newer server) still show, with a
 * generic title and nowhere to go.
 */
export function describeNotification(
  item: NotificationItem,
  renderers: Partial<NotificationRenderers>,
): NotificationView {
  const tone = SEVERITY_TONE[item.severity] ?? "info";
  const renderer = rendererOf(renderers, item.type);
  if (!renderer)
    return { title: UNKNOWN_NOTIFICATION_TITLE, detail: "", tone, href: null };
  // The server checked the keys of this type when it published the notification.
  const content = item as unknown as NotificationContent<NotificationType>;
  const openTarget =
    "openTarget" in renderer
      ? (renderer.openTarget as (target: {
          kind: string;
          ref: string;
        }) => Route)
      : null;
  return {
    title: renderer.title,
    detail: renderer.detail(content as never),
    tone,
    href:
      openTarget && item.targetCount === 1 && item.target
        ? openTarget(item.target)
        : renderer.open(content as never),
  };
}

/** Name of a notification type, for settings. */
export function notificationTypeName(
  type: string,
  renderers: Partial<NotificationRenderers>,
) {
  return rendererOf(renderers, type)?.title ?? UNKNOWN_NOTIFICATION_TITLE;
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
