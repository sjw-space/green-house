import { canManageOperations, getRequestUser } from "@/features/auth";
import { SettingsHomePage } from "@/features/settings";
import { visibleSettingsTabs } from "@/shared/config/routes";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await getRequestUser().catch(() => null);
  return (
    <SettingsHomePage
      tabs={visibleSettingsTabs({
        canManageOperations: canManageOperations(user),
        hasProfile: Boolean(user?.displayName),
      })}
      username={user?.username ?? null}
    />
  );
}
