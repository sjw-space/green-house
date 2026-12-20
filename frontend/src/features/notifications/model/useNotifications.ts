"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getNotifications,
  getNotificationSummary,
  markAllNotificationsRead,
  markNotificationRead,
  notificationQueryKeys,
} from "../api/notificationApi";

/** Header polling; SSE (phase 3) will replace the interval with server signals. */
const SUMMARY_REFRESH_MS = 60_000;

export const NOTIFICATION_LIST_SIZE = 10;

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

export function useNotificationList(open: boolean) {
  return useQuery({
    queryKey: notificationQueryKeys.list(NOTIFICATION_LIST_SIZE),
    queryFn: ({ signal }) => getNotifications(NOTIFICATION_LIST_SIZE, signal),
    enabled: open,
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
