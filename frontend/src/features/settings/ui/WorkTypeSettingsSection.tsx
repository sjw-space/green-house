"use client";

import { useMobileLayout } from "@/shared/lib/useMobileLayout";
import { useWorkTypeSettings } from "../model/useWorkTypeSettings";
import { MobileWorkTypeSettings } from "./mobile/MobileWorkTypeSettings";
import { WorkTypeTable } from "./WorkTypeTable";

export function WorkTypeSettingsSection() {
  const settings = useWorkTypeSettings();
  const mobile = useMobileLayout();
  if (mobile === null) return null;
  return mobile ? (
    <MobileWorkTypeSettings settings={settings} />
  ) : (
    <WorkTypeTable settings={settings} />
  );
}
