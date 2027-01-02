"use client";

import Link from "next/link";
import { cn } from "@/shared/lib/cn";
import { useOptionalRuntimeContext } from "@/shared/runtime/RuntimeContext";
import { InlineError } from "@/shared/ui/InlineError";
import { PhoneTopBar } from "@/shared/ui/PhoneTopBar";
import { Button } from "@/shared/ui/primitives/button";
import { StatusBadge } from "@/shared/ui/StatusBadge";
import {
  describeNotification,
  formatOccurredAt,
  NOTIFICATION_TONE_BADGE,
} from "../../lib/notificationView";
import type { NotificationItem } from "../../model/types";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationPages,
  useNotificationSummary,
} from "../../model/useNotifications";
import { useNotificationRenderers } from "../NotificationRenderersProvider";

const DEFAULT_TIME_ZONE = "Asia/Seoul";

/** The notification page on a phone; the header bell opens it. */
export function MobileNotificationList() {
  const summary = useNotificationSummary(true);
  const list = useNotificationPages();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const timeZone = useOptionalRuntimeContext()?.timeZone ?? DEFAULT_TIME_ZONE;
  const unread = summary.data?.unreadCount ?? 0;
  const latestId = summary.data?.latestId ?? null;

  return (
    <main data-flush className="bg-white">
      <PhoneTopBar count={`읽지 않음 ${unread.toLocaleString("ko-KR")}건`}>
        <Button
          type="button"
          variant="outline"
          className="h-9"
          disabled={unread === 0 || latestId == null || markAllRead.isPending}
          onClick={() => {
            if (latestId != null) markAllRead.mutate(latestId);
          }}
        >
          {markAllRead.isPending ? "처리 중…" : "모두 읽음"}
        </Button>
      </PhoneTopBar>
      {markAllRead.isError || markRead.isError ? (
        <InlineError className="m-3">
          읽음 표시를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.
        </InlineError>
      ) : null}
      {list.isPending ? (
        <Empty>불러오는 중…</Empty>
      ) : list.isLoadingError ? (
        <InlineError className="m-3">알림을 불러오지 못했습니다.</InlineError>
      ) : list.data?.length === 0 ? (
        <Empty>새 알림이 없습니다.</Empty>
      ) : (
        <ul>
          {list.data?.map((item) => (
            <Row
              key={item.id}
              item={item}
              timeZone={timeZone}
              onOpen={() => {
                if (!item.read) markRead.mutate(item.id);
              }}
            />
          ))}
        </ul>
      )}
      {list.isFetchNextPageError ? (
        <InlineError className="m-3">
          이전 알림을 불러오지 못했습니다. 다시 눌러 주세요.
        </InlineError>
      ) : null}
      {list.hasNextPage ? (
        <div className="p-3">
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full text-[0.9375rem]"
            disabled={list.isFetchingNextPage}
            onClick={() => void list.fetchNextPage()}
          >
            {list.isFetchingNextPage ? "불러오는 중…" : "이전 알림 더 보기"}
          </Button>
        </div>
      ) : null}
    </main>
  );
}

function Empty({ children }: { children: string }) {
  return (
    <p className="px-3 py-10 text-center text-[0.9375rem] text-muted-foreground">
      {children}
    </p>
  );
}

/** Read ones step back: no colour, no weight. */
function Row({
  item,
  timeZone,
  onOpen,
}: {
  item: NotificationItem;
  timeZone: string;
  onOpen: () => void;
}) {
  const view = describeNotification(item, useNotificationRenderers());
  const badge = NOTIFICATION_TONE_BADGE[view.tone];
  const rowClass = cn(
    "block min-h-15 w-full px-3 py-2.5 text-left active:bg-panel",
    item.read && "text-muted-foreground",
  );
  const content = (
    <>
      <span className="flex items-center gap-2">
        {item.read ? (
          <span className="shrink-0 text-meta">{badge.label}</span>
        ) : (
          <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge>
        )}
        <span
          className={cn(
            "min-w-0 flex-1 truncate text-base",
            !item.read && "font-semibold",
          )}
        >
          {view.title}
          {item.read ? null : <span className="sr-only">, 읽지 않음</span>}
        </span>
        <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
          {formatOccurredAt(item.lastOccurredAt, timeZone)}
        </span>
      </span>
      {view.detail ? (
        <span className="mt-0.5 block text-sm break-keep">{view.detail}</span>
      ) : null}
    </>
  );
  return (
    <li className="border-b border-border-subtle">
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
