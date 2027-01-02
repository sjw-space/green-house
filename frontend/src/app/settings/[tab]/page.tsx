import { notFound, redirect } from "next/navigation";
import { canManageOperations, getRequestUser } from "@/features/auth";
import { SettingsRoutePage } from "@/features/settings";
import {
  DEFAULT_SETTINGS_TAB,
  isSettingsTab,
  SETTINGS_ROUTE,
  visibleSettingsTabs,
} from "@/shared/config/routes";

export const dynamic = "force-dynamic";

export default async function Page({
  params,
}: {
  params: Promise<{ tab: string }>;
}) {
  const { tab } = await params;
  if (!isSettingsTab(tab)) notFound();

  const user = await getRequestUser().catch(() => null);
  const tabs = visibleSettingsTabs({
    canManageOperations: canManageOperations(user),
    hasProfile: Boolean(user?.displayName),
  });
  if (!tabs.includes(tab)) redirect(SETTINGS_ROUTE.tab(DEFAULT_SETTINGS_TAB));

  return (
    <SettingsRoutePage
      activeTab={tab}
      tabs={tabs}
      username={user?.username ?? null}
    />
  );
}
