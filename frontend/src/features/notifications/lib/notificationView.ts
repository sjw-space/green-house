import type { Route } from "next";
import { COMMON_ROUTES } from "@/shared/config/routes";
import type {
  NotificationContent,
  NotificationFigure,
  NotificationRenderer,
  NotificationRenderers,
  NotificationSummaryText,
  NotificationTargetColumn,
  NotificationTargetText,
} from "../model/renderers";
import type {
  NotificationItem,
  NotificationSeverity,
  NotificationTargetState,
  NotificationTargetStatus,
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

/** The same words as on the dashboard. */
export const NOTIFICATION_TONE_BADGE: Record<
  NotificationTone,
  { label: string; tone: "red" | "orange" | "blue" }
> = {
  critical: { label: "긴급", tone: "red" },
  warning: { label: "주의", tone: "orange" },
  info: { label: "확인", tone: "blue" },
};

/** Title of types this app does not know; the service worker template uses the same. */
export const UNKNOWN_NOTIFICATION_TITLE = "새 알림";

type AnyTarget = { kind: string; ref: string };

/** The parts of a renderer that do not depend on its type. */
type LooseRenderer = NotificationRenderer<NotificationType> & {
  openTarget?: (target: AnyTarget) => Route;
  describeTarget?: (
    target: AnyTarget & { facts: Record<string, string> },
  ) => NotificationTargetText;
};

function rendererOf(renderers: Partial<NotificationRenderers>, type: string) {
  return Object.hasOwn(renderers, type)
    ? (renderers[type as NotificationType] as LooseRenderer | undefined)
    : undefined;
}

/** Detail screen of a notification: its targets with their state now. */
export function notificationDetailHref(id: number) {
  return `${COMMON_ROUTES.notifications}/${id}` as Route;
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
  return {
    title: renderer.title,
    detail: renderer.detail(contentOf(item)),
    tone,
    href: hrefOf(item, renderer),
  };
}

// The server checked the keys of this type when it published the notification.
function contentOf(item: NotificationItem) {
  return item as unknown as NotificationContent<NotificationType> as never;
}

/**
 * One target opens it, several open the notification detail, none (old notifications) open the
 * type's list.
 */
function hrefOf(item: NotificationItem, renderer: LooseRenderer): Route {
  if (renderer.openTarget) {
    if (item.targetCount === 1 && item.target)
      return renderer.openTarget(item.target);
    if (item.targetCount > 1) return notificationDetailHref(item.id);
  }
  return renderer.open(contentOf(item));
}

/** Screen listing what the notification is about, the way it opened before targets. */
export function notificationListHref(
  item: NotificationItem,
  renderers: Partial<NotificationRenderers>,
): Route | null {
  return rendererOf(renderers, item.type)?.open(contentOf(item)) ?? null;
}

/** How a type looks beside the list; types this app does not know have only their targets. */
export type NotificationLayout = {
  /** What the notification itself counts and names, when its type has such values. */
  summary: NotificationSummaryText | null;
  /** What its targets are called. */
  targetName: string;
  targetColumns: NotificationTargetColumn[];
  /** Name of the button that opens the one thing it is about. */
  openLabel: string;
};

export function notificationLayout(
  item: NotificationItem,
  renderers: Partial<NotificationRenderers>,
): NotificationLayout {
  const renderer = rendererOf(renderers, item.type);
  return {
    summary: renderer?.summarize?.(contentOf(item)) ?? null,
    targetName: renderer?.targetName ?? "대상",
    targetColumns: renderer?.targetColumns ?? [],
    openLabel: renderer?.openLabel ?? "열기",
  };
}

export type NotificationTargetRow = NotificationTargetText & {
  key: string;
  state: NotificationTargetState;
  /** The values its module sent, for the columns of the type. */
  facts: Record<string, string>;
  /** Null for targets that no longer exist. */
  href: Route | null;
};

/** Rows of the notification detail, as the feature owning the targets words them. */
export function describeTargets(
  type: string,
  targets: NotificationTargetStatus[],
  renderers: Partial<NotificationRenderers>,
): NotificationTargetRow[] {
  const renderer = rendererOf(renderers, type);
  return targets.map((target) => {
    const text = renderer?.describeTarget?.(target) ?? {
      label: target.ref,
      details: [],
    };
    return {
      ...text,
      key: `${target.kind} ${target.ref}`,
      state: target.state,
      facts: target.facts,
      href:
        target.state === "GONE"
          ? null
          : (renderer?.openTarget?.(target) ?? null),
    };
  });
}

/** Targets without anything to handle (NONE) carry no badge. */
export const TARGET_STATE_BADGE: Partial<
  Record<
    NotificationTargetState,
    { label: string; tone: "orange" | "green" | "gray" }
  >
> = {
  OPEN: { label: "남음", tone: "orange" },
  CLOSED: { label: "처리됨", tone: "green" },
  GONE: { label: "없어짐", tone: "gray" },
};

const STATE_ORDER: Record<NotificationTargetState, number> = {
  OPEN: 0,
  NONE: 1,
  CLOSED: 2,
  GONE: 3,
};

/** What is left to handle comes first; the recorded order stays within each state. */
export function sortTargets<T extends { state: NotificationTargetState }>(
  targets: T[],
) {
  return targets.toSorted(
    (a, b) => STATE_ORDER[a.state] - STATE_ORDER[b.state],
  );
}

/** The figures of the detail when the type has none of its own: its targets by state. */
export function targetFigures(
  targetName: string,
  targets: { state: NotificationTargetState }[],
): NotificationFigure[] {
  const counts = countTargetStates(targets);
  return [
    { label: targetName, value: targets.length, unit: "건" },
    ...(counts.NONE < targets.length
      ? [
          { label: "남음", value: counts.OPEN, unit: "건", leftToDo: true },
          { label: "처리됨", value: counts.CLOSED, unit: "건" },
        ]
      : []),
    ...(counts.GONE > 0
      ? [{ label: "없어짐", value: counts.GONE, unit: "건" }]
      : []),
  ];
}

/** How many targets are in each state. */
export function countTargetStates(
  targets: { state: NotificationTargetState }[],
) {
  const counts: Record<NotificationTargetState, number> = {
    OPEN: 0,
    CLOSED: 0,
    GONE: 0,
    NONE: 0,
  };
  for (const target of targets) counts[target.state] += 1;
  return counts;
}

/** Name of a notification type, for settings. */
export function notificationTypeName(
  type: string,
  renderers: Partial<NotificationRenderers>,
) {
  return rendererOf(renderers, type)?.title ?? UNKNOWN_NOTIFICATION_TITLE;
}

/**
 * "12-20 14:30" in the farm time zone, with `year` "26-12-20 14:30". The server sends UTC
 * date-times without an offset.
 */
export function formatOccurredAt(
  utcDateTime: string,
  timeZone: string,
  { year = false }: { year?: boolean } = {},
) {
  const date = new Date(
    /[zZ]|[+-]\d\d:\d\d$/.test(utcDateTime) ? utcDateTime : `${utcDateTime}Z`,
  );
  if (Number.isNaN(date.getTime())) return "";
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  const time = `${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
  return year ? `${parts.year.slice(2)}-${time}` : time;
}

/** Badge text: hides zero and caps large counts. */
export function badgeLabel(unreadCount: number) {
  if (unreadCount <= 0) return null;
  return unreadCount > 99 ? "99+" : String(unreadCount);
}
