"use client";

import Link from "next/link";
import { Bell } from "lucide-react";
import { COMMON_ROUTES } from "@/shared/config/routes";
import { badgeLabel } from "../lib/notificationView";
import { useNotificationSummary } from "../model/useNotifications";

/**
 * Phone header bell: opens the notification page instead of a popover. The desktop bell stays
 * mounted and listens for pushes, so this one only reads the shared summary.
 */
export function NotificationBellLink() {
  const summary = useNotificationSummary(true);
  const unread = summary.data?.unreadCount ?? 0;
  const badge = badgeLabel(unread);

  return (
    <Link
      href={COMMON_ROUTES.notifications}
      className="relative flex size-11 shrink-0 items-center justify-center rounded-sm text-foreground-subtle hover:bg-muted"
      aria-label={unread > 0 ? `알림, 읽지 않은 알림 ${unread}건` : "알림"}
    >
      <Bell
        className="h-[22px] w-[22px]"
        strokeWidth={1.8}
        aria-hidden="true"
      />
      {badge ? (
        <span
          aria-hidden="true"
          className="absolute top-1 right-0.5 min-w-[18px] rounded-full bg-destructive px-1 text-center text-[11px] leading-[18px] font-bold text-white"
        >
          {badge}
        </span>
      ) : null}
    </Link>
  );
}
