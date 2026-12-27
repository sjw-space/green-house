import {
  removePushSubscription,
  savePushSubscription,
} from "../api/notificationApi";
import {
  base64UrlToBytes,
  pushAvailability,
  pushSyncAction,
  subscribedWithKey,
  type PushAvailability,
} from "../lib/pushSupport";
import type { PushSubscriptionPayload } from "./types";

// The account that turned push on in this browser, so a logout and login of the same person
// restores it without asking, and another person's login never takes it over.
const OWNER_KEY = "gms.push.owner";
const LOGOUT_WAIT_MS = 3000;

export function pushOwner() {
  try {
    return window.localStorage.getItem(OWNER_KEY);
  } catch {
    return null;
  }
}

export function setPushOwner(username: string | null) {
  try {
    if (username) window.localStorage.setItem(OWNER_KEY, username);
    else window.localStorage.removeItem(OWNER_KEY);
  } catch {
    // Private browsing may refuse storage; push then simply is not restored after a logout.
  }
}

export function browserPushAvailability(): PushAvailability {
  const ua = navigator.userAgent;
  return pushAvailability({
    secureContext: window.isSecureContext,
    serviceWorker: "serviceWorker" in navigator,
    pushManager: "PushManager" in window,
    notification: "Notification" in window,
    permission: browserPermission(),
    appleMobile:
      /iPhone|iPad|iPod/.test(ua) ||
      (ua.includes("Macintosh") && navigator.maxTouchPoints > 1),
    standalone: window.matchMedia("(display-mode: standalone)").matches,
  });
}

function browserPermission() {
  return "Notification" in window ? Notification.permission : null;
}

export async function browserSubscription() {
  if (!("serviceWorker" in navigator)) return null;
  const found = await navigator.serviceWorker.getRegistration();
  return (await found?.pushManager.getSubscription()) ?? null;
}

export function subscriptionPayload(
  subscription: PushSubscription,
): PushSubscriptionPayload {
  const json = subscription.toJSON();
  return {
    endpoint: subscription.endpoint,
    keys: { p256dh: json.keys?.p256dh ?? "", auth: json.keys?.auth ?? "" },
  };
}

/** Subscribes this browser with the server key, replacing a subscription made with an old key. */
export async function subscribeBrowser(publicKey: string) {
  if (!(await navigator.serviceWorker.getRegistration()))
    await navigator.serviceWorker.register("/sw.js");
  const worker = await navigator.serviceWorker.ready;
  const existing = await worker.pushManager.getSubscription();
  if (
    existing &&
    subscribedWithKey(existing.options.applicationServerKey, publicKey)
  )
    return existing;
  await existing?.unsubscribe();
  return worker.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: base64UrlToBytes(publicKey),
  });
}

/** Keeps the server's copy of this browser current when the app opens. */
export async function syncPushDevice(username: string, publicKey: string) {
  const availability = browserPushAvailability();
  if (availability !== "supported") return;
  const current = await browserSubscription();
  const usable =
    current &&
    subscribedWithKey(current.options.applicationServerKey, publicKey)
      ? current
      : null;
  const action = pushSyncAction({
    availability,
    permission: browserPermission(),
    subscribed: usable !== null,
    owner: pushOwner(),
    username,
  });
  if (action === "none") return;
  const next = usable ?? (await subscribeBrowser(publicKey));
  await savePushSubscription(subscriptionPayload(next));
  setPushOwner(username);
}

/**
 * Stops pushes to this browser before logging out, so a shared device shows nothing for the
 * account that left. Keeps the owner, so the same person's next login turns push back on. Never
 * blocks the logout for long: a subscription the server still holds fails on the next push and
 * is dropped there.
 */
export async function forgetPushDevice() {
  if (typeof window === "undefined") return;
  const subscription = await browserSubscription().catch(() => null);
  if (!subscription) return;
  await Promise.race([
    removePushSubscription(subscription.endpoint).catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, LOGOUT_WAIT_MS)),
  ]);
  await subscription.unsubscribe().catch(() => false);
}
