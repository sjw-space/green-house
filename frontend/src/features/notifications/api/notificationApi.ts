import { fetchApi, requestApi } from "@/shared/api/client";
import type {
  NotificationItem,
  NotificationPage,
  NotificationSummary,
} from "../model/types";

export const notificationQueryKeys = {
  all: ["notifications"] as const,
  summary: () => [...notificationQueryKeys.all, "summary"] as const,
  list: (size: number) => [...notificationQueryKeys.all, "list", size] as const,
};

export function getNotificationSummary(signal?: AbortSignal) {
  return fetchApi<NotificationSummary>("/notifications/summary", { signal });
}

export function getNotifications(size: number, signal?: AbortSignal) {
  return fetchApi<NotificationPage>(`/notifications?page=0&size=${size}`, {
    signal,
  });
}

export function markNotificationRead(id: number) {
  return requestApi<NotificationItem>(
    `/notifications/${id}/read`,
    { method: "POST" },
    "알림을 읽음으로 표시하지 못했습니다.",
  );
}

export function markAllNotificationsRead(upToId: number) {
  return requestApi<NotificationSummary>(
    "/notifications/read-all",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ upToId }),
    },
    "알림을 모두 읽음으로 표시하지 못했습니다.",
  );
}
