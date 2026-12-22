"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import {
  getNotification,
  getNotifications,
  getNotificationTargets,
  getNotificationSummary,
  markAllNotificationsRead,
  markNotificationRead,
  notificationQueryKeys,
} from "../api/notificationApi";

/** Header polling; a push received while the app is open refreshes right away. */
const SUMMARY_REFRESH_MS = 60_000;

export const NOTIFICATION_LIST_SIZE = 10;

/** The notification page shows more than the bell: a phone has no popover to peek with. */
export const NOTIFICATION_PAGE_SIZE = 30;

export function useNotificationSummary(enabled: boolean) {
  return useQuery({
    queryKey: notificationQueryKeys.summary(),
    queryFn: ({ signal }) => getNotificationSummary(signal),
    enabled,
    refetchInterval: SUMMARY_REFRESH_MS,
    refetchOnWindowFocus: true,
    staleTime: SUMMARY_REFRESH_MS / 2,
  });
}

export function useNotificationList(
  open: boolean,
  size: number = NOTIFICATION_LIST_SIZE,
) {
  return useQuery({
    queryKey: notificationQueryKeys.list(size),
    queryFn: ({ signal }) => getNotifications(size, signal),
    enabled: open,
    staleTime: 0,
  });
}

export function useNotification(id: number) {
  return useQuery({
    queryKey: notificationQueryKeys.detail(id),
    queryFn: ({ signal }) => getNotification(id, signal),
    retry: false,
  });
}

/** Refetched on every visit: targets handled elsewhere show as handled on return. */
export function useNotificationTargets(id: number) {
  return useQuery({
    queryKey: notificationQueryKeys.targets(id),
    queryFn: ({ signal }) => getNotificationTargets(id, signal),
    retry: false,
    staleTime: 0,
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: markNotificationRead,
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: notificationQueryKeys.all }),
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: markAllNotificationsRead,
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: notificationQueryKeys.all }),
  });
}

/** Refreshes notifications when the service worker receives a push while the app is open. */
export function useNotificationPushSignal() {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === "notification-push")
        void queryClient.invalidateQueries({
          queryKey: notificationQueryKeys.all,
        });
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () =>
      navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [queryClient]);
}
