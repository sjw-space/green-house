/** What this browser can do about Web Push, before asking the server. */
export type PushAvailability =
  | "supported"
  | "install-required"
  | "unsupported"
  | "blocked"
  | "insecure";

export type PushEnvironment = {
  secureContext: boolean;
  serviceWorker: boolean;
  pushManager: boolean;
  notification: boolean;
  permission: NotificationPermission | null;
  /** iPhone/iPad Safari: Web Push exists only in apps added to the home screen. */
  appleMobile: boolean;
  standalone: boolean;
};

export function pushAvailability(env: PushEnvironment): PushAvailability {
  if (!env.secureContext) return "insecure";
  if (!env.serviceWorker || !env.pushManager || !env.notification) {
    return env.appleMobile && !env.standalone
      ? "install-required"
      : "unsupported";
  }
  if (env.permission === "denied") return "blocked";
  return "supported";
}

/** VAPID public key (base64url) as the applicationServerKey bytes. */
export function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Whether a browser subscription was made with this server key (keys change on rotation). */
export function subscribedWithKey(
  applicationServerKey: ArrayBuffer | null | undefined,
  publicKey: string,
) {
  if (!applicationServerKey) return true;
  const current = new Uint8Array(applicationServerKey);
  const expected = base64UrlToBytes(publicKey);
  return (
    current.length === expected.length &&
    current.every((byte, index) => byte === expected[index])
  );
}

export type PushSyncAction = "none" | "save" | "resubscribe";

export type PushSyncState = {
  availability: PushAvailability;
  permission: NotificationPermission | null;
  /** The browser holds a subscription made with the server's current key. */
  subscribed: boolean;
  /** Account that turned push on in this browser; null when unknown. */
  owner: string | null;
  username: string;
};

/**
 * What to do when the app opens: send the browser's subscription again (browsers renew it), or
 * subscribe again after a logout dropped it. Never subscribes another account's browser.
 */
export function pushSyncAction(state: PushSyncState): PushSyncAction {
  if (state.availability !== "supported" || state.permission !== "granted")
    return "none";
  if (state.subscribed)
    return state.owner === null || state.owner === state.username
      ? "save"
      : "none";
  return state.owner === state.username ? "resubscribe" : "none";
}
