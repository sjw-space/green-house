"use client";

import Link from "next/link";
import { cn } from "@/shared/lib/cn";
import {
  describeNotification,
  formatOccurredAt,
  type NotificationTone,
} from "../lib/notificationView";
import type { NotificationItem } from "../model/types";
import { useNotificationRenderers } from "./NotificationRenderersProvider";

const TONE_DOT: Record<NotificationTone, string> = {
  critical: "bg-[#b42318]",
  warning: "bg-[#d98a00]",
  info: "bg-[#2f6fd1]",
};

/** One notification in the bell list and on the phone notification page. */
export function NotificationRow({
  item,
  timeZone,
  onOpen,
  large = false,
}: {
  item: NotificationItem;
  timeZone: string;
  onOpen: () => void;
  /** Phone page: taller rows for touch. */
  large?: boolean;
}) {
  const view = describeNotification(item, useNotificationRenderers());
  const content = (
    <>
      <span
        aria-hidden="true"
        className={cn(
          "mt-1.5 h-2 w-2 shrink-0 rounded-full",
          item.read ? "bg-transparent" : TONE_DOT[view.tone],
        )}
      />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span
            className={cn(
              "truncate text-sm",
              item.read ? "font-medium text-muted-foreground" : "font-semibold",
            )}
          >
            {view.title}
          </span>
          <span className="shrink-0 text-xs text-muted-foreground">
            {formatOccurredAt(item.lastOccurredAt, timeZone)}
          </span>
        </span>
        {view.detail ? (
          <span className="mt-0.5 block text-sm text-[#4f5d55]">
            {view.detail}
          </span>
        ) : null}
      </span>
      {item.read ? null : <span className="sr-only">읽지 않음</span>}
    </>
  );
  const rowClass = cn(
    "flex w-full gap-2 text-left hover:bg-muted",
    large ? "min-h-14 px-4 py-3" : "px-3 py-2.5",
  );

  return (
    <li>
      {view.href ? (
        <Link href={view.href} className={rowClass} onClick={onOpen}>
          {content}
        </Link>
      ) : (
        <button type="button" className={rowClass} onClick={onOpen}>
          {content}
        </button>
      )}
    </li>
  );
}
