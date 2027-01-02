"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import type { Route } from "next";
import { MOBILE_LAYOUT_QUERY } from "@/shared/config/mobileLayout";
import { COMMON_ROUTES } from "@/shared/config/routes";
import { useMobileLayout } from "@/shared/lib/useMobileLayout";
import { MobileNotificationDetail } from "./mobile/MobileNotificationDetail";
import { MobileNotificationList } from "./mobile/MobileNotificationList";
import { NotificationsScreen } from "./NotificationsScreen";

/** `/notifications`: list and detail side by side, on a phone the list alone. */
export function NotificationListPage() {
  const mobile = useMobileLayout();
  if (mobile === null) return null;
  return mobile ? <MobileNotificationList /> : <NotificationsScreen />;
}

/** `/notifications/[id]`, where the bell and phone notifications point: wide screens show it beside the list. */
export function NotificationDetailPage({ id }: { id: number }) {
  const router = useRouter();
  const wide = useMobileLayout() === false;
  useEffect(() => {
    // The first render goes by the user agent, which takes a narrow desktop window for a wide one.
    if (!wide || window.matchMedia(MOBILE_LAYOUT_QUERY).matches) return;
    router.replace(`${COMMON_ROUTES.notifications}?id=${id}` as Route);
  }, [id, router, wide]);
  return wide ? null : <MobileNotificationDetail id={id} />;
}
