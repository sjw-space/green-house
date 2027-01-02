"use client";

import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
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

export function useNotificationList(open: boolean) {
  return useQuery({
    queryKey: notificationQueryKeys.list(NOTIFICATION_LIST_SIZE),
    queryFn: ({ signal }) =>
      getNotifications(0, NOTIFICATION_LIST_SIZE, signal),
    enabled: open,
    staleTime: 0,
  });
}

/** One page of the list on wide screens. */
export function useNotificationPage(page: number, size: number) {
  return useQuery({
    queryKey: notificationQueryKeys.page(page, size),
    queryFn: ({ signal }) => getNotifications(page, size, signal),
    placeholderData: keepPreviousData,
    staleTime: 0,
  });
}

/** The notification page on a phone: older notifications are added page by page. */
export function useNotificationPages() {
  return useInfiniteQuery({
    queryKey: notificationQueryKeys.pages(NOTIFICATION_PAGE_SIZE),
    queryFn: ({ pageParam, signal }) =>
      getNotifications(pageParam, NOTIFICATION_PAGE_SIZE, signal),
    initialPageParam: 0,
    getNextPageParam: (last) =>
      last.page + 1 < last.totalPages ? last.page + 1 : undefined,
    // A notification that arrives between two pages moves the last one onto the next page too.
    select: ({ pages }) => [
      ...new Map(
        pages.flatMap((page) => page.content).map((item) => [item.id, item]),
      ).values(),
    ],
    staleTime: 0,
  });
}

export function useNotification(id: number, enabled = true) {
  return useQuery({
    queryKey: notificationQueryKeys.detail(id),
    queryFn: ({ signal }) => getNotification(id, signal),
    enabled,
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
