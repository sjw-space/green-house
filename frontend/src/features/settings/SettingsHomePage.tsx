"use client";

import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { MOBILE_LAYOUT_QUERY } from "@/shared/config/mobileLayout";
import {
  DEFAULT_SETTINGS_TAB,
  SETTINGS_ROUTE,
  type SettingsTab,
} from "@/shared/config/routes";
import { useMobileLayout } from "@/shared/lib/useMobileLayout";
import { PhoneSettingsList } from "./ui/mobile/PhoneSettingsList";

/** `/settings`: on a phone the list of settings, which wide screens have beside every setting. */
export function SettingsHomePage({
  tabs,
  username,
}: {
  tabs: SettingsTab[];
  username: string | null;
}) {
  const router = useRouter();
  const mobile = useMobileLayout();
  const wide = mobile === false;
  useEffect(() => {
    // The first render goes by the user agent, which takes a narrow desktop window for a wide one.
    if (!wide || window.matchMedia(MOBILE_LAYOUT_QUERY).matches) return;
    router.replace(SETTINGS_ROUTE.tab(DEFAULT_SETTINGS_TAB) as Route);
  }, [router, wide]);
  return mobile ? <PhoneSettingsList tabs={tabs} username={username} /> : null;
}
