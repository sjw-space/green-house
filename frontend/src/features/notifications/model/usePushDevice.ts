"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import {
  getPushConfig,
  getPushPreferences,
  pushQueryKeys,
  removePushSubscription,
  savePushSubscription,
  sendTestPush,
  updatePushPreference,
} from "../api/notificationApi";
import { subscribedWithKey, type PushAvailability } from "../lib/pushSupport";
import {
  browserPushAvailability,
  browserSubscription,
  pushOwner,
  setPushOwner,
  subscribeBrowser,
  subscriptionPayload,
} from "./pushDevice";
import type { NotificationType } from "./types";

export class PushPermissionError extends Error {}

/** Permission may change in the browser settings while the page is hidden. */
function subscribeToVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

/**
 * Web Push on this browser for the signed-in user. The browser owns the subscription; the server
 * keeps a copy, refreshed whenever the app opens (PushDeviceSync).
 */
export function usePushDevice(username: string | null) {
  const queryClient = useQueryClient();
  const config = useQuery({
    queryKey: pushQueryKeys.config(),
    queryFn: ({ signal }) => getPushConfig(signal),
    staleTime: 5 * 60_000,
  });
  // Browser capabilities and the permission: read on every render, null on the server.
  const availability = useSyncExternalStore<PushAvailability | null>(
    subscribeToVisibility,
    browserPushAvailability,
    () => null,
  );
  const readable = availability === "supported" || availability === "blocked";
  // A subscription another account turned on is shown as off: turning it on moves it to this one.
  const subscriptionKey = pushQueryKeys.subscription(username);
  const found = useQuery({
    queryKey: subscriptionKey,
    queryFn: async () => {
      const subscription = await browserSubscription();
      const owner = pushOwner();
      return subscription && (owner === null || owner === username)
        ? subscription
        : null;
    },
    enabled: readable,
    // Asks this browser, not the server.
    networkMode: "always",
    retry: false,
    staleTime: 0,
  });
  const subscription = found.data ?? null;
  const setSubscription = (next: PushSubscription | null) =>
    queryClient.setQueryData(subscriptionKey, next);

  const publicKey = config.data?.enabled ? config.data.publicKey : null;
  const current =
    subscription &&
    publicKey &&
    subscribedWithKey(subscription.options.applicationServerKey, publicKey)
      ? subscription
      : null;

  const enable = useMutation({
    mutationFn: async () => {
      if (!publicKey || !username) throw new Error("push is not available");
      const permission = await Notification.requestPermission();
      if (permission !== "granted") throw new PushPermissionError(permission);
      const next = await subscribeBrowser(publicKey);
      await savePushSubscription(subscriptionPayload(next));
      setPushOwner(username);
      return next;
    },
    onSuccess: (next) => setSubscription(next),
  });

  const disable = useMutation({
    mutationFn: async () => {
      if (!subscription) return;
      await removePushSubscription(subscription.endpoint);
      await subscription.unsubscribe();
      setPushOwner(null);
    },
    onSuccess: () => setSubscription(null),
  });

  const test = useMutation({ mutationFn: sendTestPush });

  return {
    config,
    availability,
    loading: availability === null || (readable && found.isPending),
    subscribed: current !== null,
    enable,
    disable,
    test,
  };
}

/** Notification types the user receives and whether each pushes; shared by all their devices. */
export function usePushPreferences(enabled: boolean) {
  const queryClient = useQueryClient();
  const preferences = useQuery({
    queryKey: pushQueryKeys.preferences(),
    queryFn: ({ signal }) => getPushPreferences(signal),
    enabled,
  });
  const update = useMutation({
    mutationFn: ({ type, on }: { type: NotificationType; on: boolean }) =>
      updatePushPreference(type, on),
    onSuccess: (next) =>
      queryClient.setQueryData(pushQueryKeys.preferences(), next),
  });
  return { preferences, update };
}
