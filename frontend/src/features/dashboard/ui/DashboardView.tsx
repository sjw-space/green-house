"use client";

import { useMobileLayout } from "@/shared/lib/useMobileLayout";
import type { DashboardOverview } from "../model/types";
import { DashboardScreen } from "./DashboardScreen";
import { MobileDashboard } from "./mobile/MobileDashboard";

export function DashboardView({ overview }: { overview: DashboardOverview }) {
  const mobile = useMobileLayout();
  if (mobile === null) return null;
  return mobile ? (
    <MobileDashboard overview={overview} />
  ) : (
    <DashboardScreen overview={overview} />
  );
}
