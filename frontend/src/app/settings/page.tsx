import { getRequestUser } from "@/features/auth";
import { SettingsPage } from "@/features/settings";

export default async function Page() {
  const user = await getRequestUser().catch(() => null);
  // Work types and matching rules are ADMIN APIs. With authentication off there is no user and the
  // server allows every request, so the sections stay visible.
  const canManageOperations = user == null || user.role === "ADMIN";

  return (
    <SettingsPage
      demoMode={process.env.DEMO_MODE === "true"}
      canManageOperations={canManageOperations}
    />
  );
}
