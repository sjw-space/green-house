"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { cn } from "@/shared/lib/cn";
import { useUrlSearchParamsWriter } from "@/shared/lib/useUrlSearchParamsWriter";
import { useOptionalRuntimeContext } from "@/shared/runtime/RuntimeContext";
import { DataTable } from "@/shared/ui/DataTable";
import { DetailEmpty } from "@/shared/ui/DetailCard";
import { Button } from "@/shared/ui/primitives/button";
import { StatusBadge, type StatusBadgeTone } from "@/shared/ui/StatusBadge";
import { TabError, TabLayout, TabSplit } from "@/shared/ui/TabLayout";
import {
  NOTIFICATION_TABLE_SIZES,
  readNotificationRoute,
  writeNotificationRoute,
  type NotificationRoute,
} from "../lib/notificationRoute";
import {
  describeNotification,
  formatOccurredAt,
  type NotificationTone,
} from "../lib/notificationView";
import type { NotificationItem } from "../model/types";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationPage,
  useNotificationSummary,
} from "../model/useNotifications";
import { NotificationPanel } from "./NotificationPanel";
import { useNotificationRenderers } from "./NotificationRenderersProvider";

const DEFAULT_TIME_ZONE = "Asia/Seoul";
const NO_ITEMS: NotificationItem[] = [];

/** The same words as on the dashboard. */
const TONE: Record<
  NotificationTone,
  { label: string; badge: StatusBadgeTone }
> = {
  critical: { label: "긴급", badge: "red" },
  warning: { label: "주의", badge: "orange" },
  info: { label: "확인", badge: "blue" },
};

/** Notifications on wide screens: the list, and the picked one beside it. */
export function NotificationsScreen() {
  const route = readNotificationRoute(useSearchParams());
  const write = useUrlSearchParamsWriter();
  const renderers = useNotificationRenderers();
  const timeZone = useOptionalRuntimeContext()?.timeZone ?? DEFAULT_TIME_ZONE;
  const list = useNotificationPage(route.page, route.size);
  const summary = useNotificationSummary(true);
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  const items = list.data?.content ?? NO_ITEMS;
  const unread = summary.data?.unreadCount ?? 0;
  const latestId = summary.data?.latestId ?? null;
  // Without a picked one the first shows, and stays unread until it is pressed.
  const selectedId = route.id ?? items[0]?.id ?? null;

  function navigate(patch: Partial<NotificationRoute>) {
    write(
      (params) => writeNotificationRoute(params, { ...route, ...patch }),
      "push",
    );
  }

  const columns = useMemo<ColumnDef<NotificationItem, unknown>[]>(
    () => [
      {
        id: "occurredAt",
        header: "시각",
        size: 136,
        cell: ({ row }) => (
          <ReadText item={row.original}>
            {formatOccurredAt(row.original.lastOccurredAt, timeZone, {
              year: true,
            })}
          </ReadText>
        ),
      },
      {
        id: "severity",
        header: "구분",
        size: 62,
        cell: ({ row }) => {
          const tone = TONE[describeNotification(row.original, renderers).tone];
          return row.original.read ? (
            <ReadText item={row.original}>{tone.label}</ReadText>
          ) : (
            <StatusBadge tone={tone.badge}>{tone.label}</StatusBadge>
          );
        },
      },
      {
        id: "title",
        header: "알림",
        size: 124,
        meta: { hideable: false },
        cell: ({ row }) => (
          <ReadText item={row.original} className="font-semibold">
            {describeNotification(row.original, renderers).title}
            {row.original.read ? null : (
              <span className="sr-only">, 읽지 않음</span>
            )}
          </ReadText>
        ),
      },
      {
        id: "detail",
        header: "내용",
        size: 430,
        cell: ({ row }) => (
          <ReadText item={row.original}>
            {describeNotification(row.original, renderers).detail}
          </ReadText>
        ),
      },
    ],
    [renderers, timeZone],
  );

  return (
    <main className="h-full min-h-0">
      <TabLayout>
        <TabError
          message={
            markAllRead.isError || markRead.isError
              ? "읽음 표시를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요."
              : null
          }
        />
        <TabSplit
          flush
          resizeKey="notifications"
          columns="lg:grid-cols-[clamp(28rem,100%-37rem,50rem)_minmax(0,1fr)]"
        >
          <DataTable
            pageList
            scrollToSelected
            actions={
              <Button
                variant="outline"
                disabled={
                  unread === 0 || latestId == null || markAllRead.isPending
                }
                onClick={() => {
                  if (latestId != null) markAllRead.mutate(latestId);
                }}
              >
                {markAllRead.isPending ? "처리 중…" : "모두 읽음"}
              </Button>
            }
            columns={columns}
            data={items}
            emptyMessage="새 알림이 없습니다."
            errorMessage={
              list.isLoadingError ? "알림을 불러오지 못했습니다." : null
            }
            getRowId={(item) => String(item.id)}
            isLoading={list.isPending}
            pageIndex={route.page}
            pageSize={route.size}
            pageSizeOptions={NOTIFICATION_TABLE_SIZES}
            selectedRowId={selectedId == null ? null : String(selectedId)}
            settingsKey="notifications"
            title="알림"
            totalLabel={`${(list.data?.totalElements ?? 0).toLocaleString("ko-KR")}건 · 읽지 않음 ${unread.toLocaleString("ko-KR")}건`}
            totalPages={list.data?.totalPages ?? 0}
            onPageChange={(page) => navigate({ page, id: null })}
            onPageSizeChange={(size) => navigate({ page: 0, size, id: null })}
            onRowClick={(item) => {
              if (!item.read) markRead.mutate(item.id);
              if (item.id !== route.id) navigate({ id: item.id });
            }}
          />
          {selectedId == null ? (
            <DetailEmpty>
              {list.isPending ? "불러오는 중…" : "표시할 알림이 없습니다."}
            </DetailEmpty>
          ) : (
            <NotificationPanel
              key={selectedId}
              id={selectedId}
              listed={items.find((item) => item.id === selectedId) ?? null}
              timeZone={timeZone}
            />
          )}
        </TabSplit>
      </TabLayout>
    </main>
  );
}

/** Read notifications step back: no colour, no weight. */
function ReadText({
  children,
  className,
  item,
}: {
  children: React.ReactNode;
  className?: string;
  item: NotificationItem;
}) {
  return (
    <span className={cn(item.read ? "text-muted-foreground" : className)}>
      {children}
    </span>
  );
}
