"use client";

import { useQuery } from "@tanstack/react-query";
import { getApiErrorMessage } from "@/shared/api/client";
import { useMobileLayout } from "@/shared/lib/useMobileLayout";
import type { SalesPerformanceRouteState } from "../../lib/salesPerformanceRouteState";
import type { VarietyStatsRouteState } from "../../lib/varietyStatsRouteState";
import { varietyStatsQueryOptions } from "../../model/salesPerformanceQueryOptions";
import type { VarietyStats } from "../../model/types";
import { MobileVarietyStats } from "../mobile/MobileVarietyStats";
import { VarietyStatsScreen } from "./VarietyStatsScreen";

/** PC와 휴대폰 화면이 함께 쓰는 값. */
export type VarietyStatsView = {
  stats: VarietyStatsRouteState;
  data: VarietyStats | undefined;
  loading: boolean;
  error: string | null;
  onChange: (stats: VarietyStatsRouteState) => void;
  onClose: () => void;
};

/** 품종(또는 품종+규격) 하나의 판매 통계. */
export function VarietyStatsPage({
  list,
  stats,
  onChange,
  onClose,
}: {
  list: SalesPerformanceRouteState;
  stats: VarietyStatsRouteState;
  onChange: (stats: VarietyStatsRouteState) => void;
  onClose: () => void;
}) {
  const report = useQuery(varietyStatsQueryOptions(stats, list));
  const mobile = useMobileLayout();
  if (mobile === null) return null;
  const screen: VarietyStatsView = {
    stats,
    data: report.data,
    loading: report.isFetching,
    error: report.error
      ? getApiErrorMessage(report.error, "판매 통계를 불러오지 못했습니다.")
      : null,
    onChange,
    onClose,
  };
  return mobile ? (
    <MobileVarietyStats screen={screen} />
  ) : (
    <VarietyStatsScreen screen={screen} />
  );
}
