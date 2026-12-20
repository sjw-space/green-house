"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { getPushConfig, pushQueryKeys } from "../api/notificationApi";
import { browserPushAvailability, syncPushDevice } from "../model/pushDevice";

// Once per page load and account: the app shell stays mounted across navigation.
let syncedFor: string | null = null;

/**
 * Re-sends this browser's push subscription when the app opens, so a subscription the browser
 * renewed, or one a logout dropped, keeps receiving without a visit to the settings screen.
 */
export function PushDeviceSync({ username }: { username: string }) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (syncedFor === username) return;
    if (browserPushAvailability() !== "supported") return;
    if (Notification.permission !== "granted") return;
    syncedFor = username;
    queryClient
      .fetchQuery({
        queryKey: pushQueryKeys.config(),
        queryFn: ({ signal }) => getPushConfig(signal),
        staleTime: 5 * 60_000,
      })
      .then((config) =>
        config.enabled && config.publicKey
          ? syncPushDevice(username, config.publicKey)
          : undefined,
      )
      .catch(() => {
        // Tried again on the next page load.
        syncedFor = null;
      });
  }, [queryClient, username]);

  return null;
}
