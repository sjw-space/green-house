"use client";

import { StatusBadge } from "@/shared/ui/StatusBadge";
import { usePushDevice } from "../model/usePushDevice";

/** Whether this browser receives phone notifications, for the list of settings. */
export function PushStatus({ username }: { username: string | null }) {
  const { availability, config, loading, subscribed } = usePushDevice(username);
  if (loading || !config.data) return null;
  if (!config.data.enabled || !username) return <>사용 안 함</>;
  if (subscribed) return <>켜짐</>;
  if (availability === "blocked")
    return <StatusBadge tone="orange">차단됨</StatusBadge>;
  return <>{availability === "supported" ? "꺼짐" : "지원 안 함"}</>;
}
