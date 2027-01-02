import { fetchApi, requestApi } from "@/shared/api/client";
import type {
  NotificationItem,
  NotificationPage,
  NotificationSummary,
  NotificationTargetStatus,
  NotificationType,
  PushConfig,
  PushPreferences,
  PushSubscriptionPayload,
  PushTestResult,
} from "../model/types";

export const notificationQueryKeys = {
  all: ["notifications"] as const,
  summary: () => [...notificationQueryKeys.all, "summary"] as const,
  list: (size: number) => [...notificationQueryKeys.all, "list", size] as const,
  page: (page: number, size: number) =>
    [...notificationQueryKeys.all, "page", page, size] as const,
  pages: (size: number) =>
    [...notificationQueryKeys.all, "pages", size] as const,
  detail: (id: number) => [...notificationQueryKeys.all, "detail", id] as const,
  targets: (id: number) =>
    [...notificationQueryKeys.all, "targets", id] as const,
};

export const pushQueryKeys = {
  config: () => ["push", "config"] as const,
  preferences: () => ["push", "preferences"] as const,
  /** Of this browser, as the account sees it. */
  subscription: (username: string | null) =>
    ["push", "subscription", username] as const,
};

export function getNotificationSummary(signal?: AbortSignal) {
  return fetchApi<NotificationSummary>("/notifications/summary", { signal });
}

export function getNotifications(
  page: number,
  size: number,
  signal?: AbortSignal,
) {
  return fetchApi<NotificationPage>(
    `/notifications?page=${page}&size=${size}`,
    { signal },
  );
}

export function getNotification(id: number, signal?: AbortSignal) {
  return fetchApi<NotificationItem>(`/notifications/${id}`, { signal });
}

/** Every target (at most 200) with its state now. */
export function getNotificationTargets(id: number, signal?: AbortSignal) {
  return fetchApi<NotificationTargetStatus[]>(`/notifications/${id}/targets`, {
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

export function getPushConfig(signal?: AbortSignal) {
  return fetchApi<PushConfig>("/push/config", { signal });
}

export function savePushSubscription(subscription: PushSubscriptionPayload) {
  return requestApi<PushConfig>(
    "/push/subscriptions",
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(subscription),
    },
    "이 기기의 알림 설정을 저장하지 못했습니다.",
  );
}

export function removePushSubscription(endpoint: string) {
  return requestApi<PushConfig>(
    "/push/subscriptions/remove",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ endpoint }),
    },
    "이 기기의 알림을 끄지 못했습니다.",
  );
}

export function getPushPreferences(signal?: AbortSignal) {
  return fetchApi<PushPreferences>("/push/preferences", { signal });
}

export function updatePushPreference(type: NotificationType, enabled: boolean) {
  return requestApi<PushPreferences>(
    `/push/preferences/${type}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled }),
    },
    "받을 알림 설정을 저장하지 못했습니다.",
  );
}

export function sendTestPush() {
  return requestApi<PushTestResult>(
    "/push/test",
    { method: "POST" },
    "테스트 알림을 보내지 못했습니다.",
  );
}
