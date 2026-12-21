import assert from "node:assert/strict";
import test from "node:test";
import {
  base64UrlToBytes,
  pushAvailability,
  pushSyncAction,
  subscribedWithKey,
} from "../src/features/notifications/lib/pushSupport.ts";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { auctionNotificationWording } from "../src/features/sales/lib/auctionNotificationWording.ts";

// The built service worker, run without a browser to reach its notificationText.
const worker = vm.createContext({
  self: { addEventListener() {} },
  clients: {},
});
vm.runInContext(
  readFileSync(new URL("../public/sw.js", import.meta.url), "utf-8"),
  worker,
);
const { notificationText } = worker;

const desktop = {
  secureContext: true,
  serviceWorker: true,
  pushManager: true,
  notification: true,
  permission: "default",
  appleMobile: false,
  standalone: false,
};

test("push availability explains why a browser cannot subscribe", () => {
  assert.equal(pushAvailability(desktop), "supported");
  assert.equal(
    pushAvailability({ ...desktop, permission: "denied" }),
    "blocked",
  );
  assert.equal(
    pushAvailability({ ...desktop, secureContext: false }),
    "insecure",
  );
  assert.equal(
    pushAvailability({ ...desktop, pushManager: false }),
    "unsupported",
  );
  // iPhone Safari tabs lack PushManager until the app is added to the home screen.
  assert.equal(
    pushAvailability({ ...desktop, pushManager: false, appleMobile: true }),
    "install-required",
  );
  assert.equal(
    pushAvailability({
      ...desktop,
      pushManager: false,
      appleMobile: true,
      standalone: true,
    }),
    "unsupported",
  );
});

test("VAPID keys decode from base64url and match subscriptions", () => {
  const key =
    "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8";
  const bytes = base64UrlToBytes(key);
  assert.equal(bytes.length, 65);
  assert.equal(bytes[0], 4);
  assert.equal(Buffer.from(bytes).toString("base64url"), key);
  assert.equal(subscribedWithKey(bytes.buffer, key), true);
  assert.equal(subscribedWithKey(new Uint8Array(65).buffer, key), false);
  // Browsers that do not expose the key are trusted.
  assert.equal(subscribedWithKey(null, key), true);
});

test("phone notifications use the app's wording", () => {
  const item = {
    type: "AUCTION_RESULT_ARRIVED",
    counts: { results: 1200 },
    attributes: { auctionHouseName: "음성", auctionDate: "2026-12-20" },
  };
  assert.deepEqual(
    { ...notificationText(item) },
    { title: "경매 결과 도착", detail: "음성 · 12-20 경매 1,200건" },
  );
  assert.equal(
    notificationText(item).detail,
    auctionNotificationWording.AUCTION_RESULT_ARRIVED.detail(item),
  );
  assert.deepEqual(
    {
      ...notificationText({
        type: "SOMETHING_NEW",
        counts: {},
        attributes: {},
      }),
    },
    { title: "새 알림", detail: "" },
  );
  // A malformed message still shows its title.
  assert.deepEqual(
    { ...notificationText({ type: "AUCTION_RESULT_ARRIVED", counts: {} }) },
    { title: "경매 결과 도착", detail: "" },
  );
});

test("opening the app re-sends or restores only the owner's subscription", () => {
  const base = {
    availability: "supported",
    permission: "granted",
    subscribed: true,
    owner: "user-a",
    username: "user-a",
  };
  assert.equal(pushSyncAction(base), "save");
  // Turned on before owners were recorded.
  assert.equal(pushSyncAction({ ...base, owner: null }), "save");
  // A logout dropped it; the same person signs in again.
  assert.equal(pushSyncAction({ ...base, subscribed: false }), "resubscribe");
  // Someone else signs in on the same browser.
  assert.equal(pushSyncAction({ ...base, username: "user-b" }), "none");
  assert.equal(
    pushSyncAction({ ...base, subscribed: false, username: "user-b" }),
    "none",
  );
  // Turned off, or never turned on.
  assert.equal(
    pushSyncAction({ ...base, subscribed: false, owner: null }),
    "none",
  );
  assert.equal(pushSyncAction({ ...base, permission: "default" }), "none");
  assert.equal(pushSyncAction({ ...base, availability: "blocked" }), "none");
});
