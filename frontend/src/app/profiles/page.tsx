import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getRequestUser } from "@/features/auth";
import { ProfileSelectRoute } from "./ProfileSelectRoute";

export default async function Page() {
  const user = await getRequestUser().catch(() => null);
  // Without profiles (or authentication) the signed-in account is the user.
  if (!user || (!user.profileRequired && !user.displayName)) redirect("/");
  return (
    <Suspense>
      <ProfileSelectRoute
        currentProfileId={user.displayName ? user.username : null}
      />
    </Suspense>
  );
}
