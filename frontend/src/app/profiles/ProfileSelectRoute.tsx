"use client";

import { ProfileSelectPage } from "@/features/auth";
import { forgetPushDevice } from "@/features/notifications";

/** Switching person stops pushes to this device for the previous profile, like signing out. */
export function ProfileSelectRoute({
  currentProfileId,
}: {
  currentProfileId: string | null;
}) {
  return (
    <ProfileSelectPage
      currentProfileId={currentProfileId}
      onBeforeSwitch={forgetPushDevice}
    />
  );
}
