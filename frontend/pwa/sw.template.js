// Service worker source. scripts/build-service-worker.mjs writes public/sw.js from this file and
// the app's notification wording (src/features/notifications/lib/notificationText.ts).
/* global self, clients */

/* __NOTIFICATION_TEXT__ */

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  event.waitUntil(showPush(event));
});

async function showPush(event) {
  let message = {};
  try {
    message = event.data ? event.data.json() : {};
  } catch {
    message = {};
  }
  // Open pages refresh the bell right away.
  const windows = await clients.matchAll({
    type: "window",
    includeUncontrolled: true,
  });
  for (const client of windows)
    client.postMessage({ type: "notification-push" });

  if (message.kind === "notification" && message.notification) {
    const item = message.notification;
    const text = notificationText(item);
    return self.registration.showNotification(text.title, {
      body: text.detail,
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag: `notification-${item.id}`,
      renotify: true,
      data: { url: `/notifications/open/${item.id}` },
    });
  }
  return self.registration.showNotification("GMS 알림 확인", {
    body: "이 기기에서 알림을 받을 수 있습니다.",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    tag: "push-test",
    data: { url: "/settings/notifications" },
  });
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(openUrl(url));
});

async function openUrl(url) {
  const windows = await clients.matchAll({
    type: "window",
    includeUncontrolled: true,
  });
  for (const client of windows) {
    if ("focus" in client) {
      await client.focus();
      if ("navigate" in client) return client.navigate(url);
      return undefined;
    }
  }
  return clients.openWindow(url);
}
