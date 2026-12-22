"use client";

import { useOptionalRuntimeContext } from "@/shared/runtime/RuntimeContext";
import { InlineError } from "@/shared/ui/InlineError";
import { Button } from "@/shared/ui/primitives/button";
import {
  NOTIFICATION_PAGE_SIZE,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationList,
  useNotificationSummary,
} from "../model/useNotifications";
import { NotificationRow } from "./NotificationRow";

const DEFAULT_TIME_ZONE = "Asia/Seoul";

/** Latest notifications on a page of their own; the phone header bell opens it. */
export function NotificationListPage() {
  const summary = useNotificationSummary(true);
  const list = useNotificationList(true, NOTIFICATION_PAGE_SIZE);
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const timeZone = useOptionalRuntimeContext()?.timeZone ?? DEFAULT_TIME_ZONE;
  const unread = summary.data?.unreadCount ?? 0;
  const latestId = summary.data?.latestId ?? null;

  return (
    <section className="mx-auto w-full max-w-2xl overflow-hidden rounded-md border border-border bg-white shadow-sm">
      <div className="flex items-center justify-between gap-2 border-b border-border-subtle px-4 py-2">
        <p className="text-sm text-muted-foreground">
          읽지 않은 알림{" "}
          <span className="font-semibold text-foreground">{unread}</span>건
        </p>
        <Button
          type="button"
          variant="ghost"
          disabled={unread === 0 || latestId == null || markAllRead.isPending}
          onClick={() => {
            if (latestId != null) markAllRead.mutate(latestId);
          }}
        >
          {markAllRead.isPending ? "처리 중…" : "모두 읽음"}
        </Button>
      </div>

      {list.isPending ? (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">
          불러오는 중…
        </p>
      ) : list.isError ? (
        <InlineError className="m-4">알림을 불러오지 못했습니다.</InlineError>
      ) : list.data.content.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">
          새 알림이 없습니다.
        </p>
      ) : (
        <ul className="divide-y divide-border-subtle">
          {list.data.content.map((item) => (
            <NotificationRow
              key={item.id}
              item={item}
              timeZone={timeZone}
              large
              onOpen={() => {
                if (!item.read) markRead.mutate(item.id);
              }}
            />
          ))}
        </ul>
      )}
      {markAllRead.isError || markRead.isError ? (
        <InlineError className="m-4">
          읽음 표시를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.
        </InlineError>
      ) : null}
    </section>
  );
}
