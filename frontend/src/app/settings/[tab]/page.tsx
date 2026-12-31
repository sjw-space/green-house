import { notFound, redirect } from "next/navigation";
import { canManageOperations, getRequestUser } from "@/features/auth";
import { SettingsRoutePage } from "@/features/settings";
import {
  DEFAULT_SETTINGS_TAB,
  isAdminOnlySettingsTab,
  isProfileOnlySettingsTab,
  isSettingsTab,
  SETTINGS_ROUTE,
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
  if (
    (isAdminOnlySettingsTab(tab) && !canManageOperations(user)) ||
    (isProfileOnlySettingsTab(tab) && !user?.displayName)
  ) {
    redirect(SETTINGS_ROUTE.tab(DEFAULT_SETTINGS_TAB));
  }

  return (
    <SettingsRoutePage activeTab={tab} username={user?.username ?? null} />
  );
}
