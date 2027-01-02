"use client";

import Link from "next/link";
import { useState } from "react";
import { Bell } from "lucide-react";
import { COMMON_ROUTES } from "@/shared/config/routes";
import { useOptionalRuntimeContext } from "@/shared/runtime/RuntimeContext";
import { InlineError } from "@/shared/ui/InlineError";
import { Button } from "@/shared/ui/primitives/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/shared/ui/primitives/popover";
import { cn } from "@/shared/lib/cn";
import { badgeLabel } from "../lib/notificationView";
import { NotificationRow } from "./NotificationRow";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationList,
  useNotificationPushSignal,
  useNotificationSummary,
} from "../model/useNotifications";

const DEFAULT_TIME_ZONE = "Asia/Seoul";

/**
 * Header bell: unread notification count and the latest notifications. What still needs work
 * today lives on the dashboard; the bell only reports what happened.
 */
export function NotificationBell({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const summary = useNotificationSummary(true);
  useNotificationPushSignal();
  const list = useNotificationList(open);
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const timeZone = useOptionalRuntimeContext()?.timeZone ?? DEFAULT_TIME_ZONE;

  const unread = summary.data?.unreadCount ?? 0;
  const latestId = summary.data?.latestId ?? null;
  const badge = badgeLabel(unread);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) void summary.refetch();
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          // Same shape as the business date beside it; the padding widens the touch target
          // and the negative margin keeps the thin header row at its height.
          className={cn(
            "-mx-1.5 -my-1.5 flex items-center gap-2 rounded-md px-1.5 py-1.5 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-foreground",
            badge ? "font-semibold text-[#d92d20]" : "text-[#4f5d55]",
            className,
          )}
          aria-label={unread > 0 ? `알림, 읽지 않은 알림 ${unread}건` : "알림"}
        >
          <Bell
            className={cn(
              "h-[1.25em] w-[1.25em] shrink-0",
              badge ? "text-[#d92d20]" : "text-[#6c7a72]",
            )}
            strokeWidth={1.8}
            aria-hidden="true"
          />
          <span aria-hidden="true">{badge ? `알림 ${badge}` : "알림"}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-96 p-0">
        <div className="flex items-center justify-between border-b border-border-subtle px-3 py-2">
          <p className="text-base font-semibold">알림</p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={unread === 0 || latestId == null || markAllRead.isPending}
            onClick={() => {
              if (latestId != null) markAllRead.mutate(latestId);
            }}
          >
            {markAllRead.isPending ? "처리 중…" : "모두 읽음"}
          </Button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto">
          {list.isPending ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              불러오는 중…
            </p>
          ) : list.isError ? (
            <InlineError className="m-3">
              알림을 불러오지 못했습니다.
            </InlineError>
          ) : list.data.content.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              새 알림이 없습니다.
            </p>
          ) : (
            <ul className="divide-y divide-border-subtle">
              {list.data.content.map((item) => (
                <NotificationRow
                  key={item.id}
                  item={item}
                  timeZone={timeZone}
                  onOpen={() => {
                    if (!item.read) markRead.mutate(item.id);
                    setOpen(false);
                  }}
                />
              ))}
            </ul>
          )}
          {markAllRead.isError || markRead.isError ? (
            <InlineError className="m-3">
              읽음 표시를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.
            </InlineError>
          ) : null}
        </div>

        <div className="flex justify-between border-t border-border-subtle px-3 py-2">
          <Link
            href={COMMON_ROUTES.notifications}
            className="text-sm font-medium text-accent-foreground hover:underline"
            onClick={() => setOpen(false)}
          >
            알림 전체 보기
          </Link>
          <Link
            href={COMMON_ROUTES.home}
            className="text-sm font-medium text-accent-foreground hover:underline"
            onClick={() => setOpen(false)}
          >
            오늘 확인할 일 보기
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
