"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  getPushConfig,
  pushQueryKeys,
  removePushSubscription,
  savePushSubscription,
  sendTestPush,
} from "../api/notificationApi";
import {
  base64UrlToBytes,
  pushAvailability,
  subscribedWithKey,
  type PushAvailability,
} from "../lib/pushSupport";
import type { PushSubscriptionPayload } from "./types";

export class PushPermissionError extends Error {}

function currentAvailability(): PushAvailability {
  const ua = navigator.userAgent;
  return pushAvailability({
    secureContext: window.isSecureContext,
    serviceWorker: "serviceWorker" in navigator,
    pushManager: "PushManager" in window,
    notification: "Notification" in window,
    permission: "Notification" in window ? Notification.permission : null,
    appleMobile:
      /iPhone|iPad|iPod/.test(ua) ||
      (ua.includes("Macintosh") && navigator.maxTouchPoints > 1),
    standalone: window.matchMedia("(display-mode: standalone)").matches,
  });
}

/** Permission may change in the browser settings while the page is hidden. */
function subscribeToVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

async function registration() {
  const existing = await navigator.serviceWorker.getRegistration();
  if (!existing) await navigator.serviceWorker.register("/sw.js");
  return navigator.serviceWorker.ready;
}

function payload(subscription: PushSubscription): PushSubscriptionPayload {
  const json = subscription.toJSON();
  return {
    endpoint: subscription.endpoint,
    keys: { p256dh: json.keys?.p256dh ?? "", auth: json.keys?.auth ?? "" },
  };
}

/**
 * Web Push on this browser. The browser owns the subscription (local state); the server keeps a
 * copy so it can send, refreshed on every visit because browsers renew subscriptions.
 */
export function usePushDevice() {
  const config = useQuery({
    queryKey: pushQueryKeys.config(),
    queryFn: ({ signal }) => getPushConfig(signal),
    staleTime: 5 * 60_000,
  });
  // Browser capabilities and the permission: read on every render, null on the server.
  const availability = useSyncExternalStore<PushAvailability | null>(
    subscribeToVisibility,
    currentAvailability,
    () => null,
  );
  const readable = availability === "supported" || availability === "blocked";
  // undefined while the browser is being asked.
  const [subscription, setSubscription] = useState<
    PushSubscription | null | undefined
  >(undefined);

  useEffect(() => {
    if (!readable) return;
    let active = true;
    navigator.serviceWorker
      .getRegistration()
      .then((found) => found?.pushManager.getSubscription() ?? null)
      .then((found) => {
        if (active) setSubscription(found);
      })
      .catch(() => {
        if (active) setSubscription(null);
      });
    return () => {
      active = false;
    };
  }, [readable]);

  const publicKey = config.data?.enabled ? config.data.publicKey : null;
  const current =
    subscription &&
    publicKey &&
    subscribedWithKey(subscription.options.applicationServerKey, publicKey)
      ? subscription
      : null;

  // Keep the server's copy of this browser current; the request is idempotent.
  useEffect(() => {
    if (current) savePushSubscription(payload(current)).catch(() => {});
  }, [current]);

  const enable = useMutation({
    mutationFn: async () => {
      if (!publicKey) throw new Error("push is not configured");
      const permission = await Notification.requestPermission();
      if (permission !== "granted") throw new PushPermissionError(permission);
      const worker = await registration();
      let next = await worker.pushManager.getSubscription();
      if (
        next &&
        !subscribedWithKey(next.options.applicationServerKey, publicKey)
      ) {
        await next.unsubscribe();
        next = null;
      }
      next ??= await worker.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: base64UrlToBytes(publicKey),
      });
      await savePushSubscription(payload(next));
      return next;
    },
    onSuccess: (next) => setSubscription(next),
  });

  const disable = useMutation({
    mutationFn: async () => {
      if (!subscription) return;
      await removePushSubscription(subscription.endpoint);
      await subscription.unsubscribe();
    },
    onSuccess: () => setSubscription(null),
  });

  const test = useMutation({ mutationFn: sendTestPush });

  return {
    config,
    availability,
    loading: availability === null || (readable && subscription === undefined),
    subscribed: current !== null,
    enable,
    disable,
    test,
  };
}
