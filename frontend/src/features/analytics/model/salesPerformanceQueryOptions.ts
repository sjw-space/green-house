import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import {
  getSalesPerformance,
  getSalesPerformanceFilterOptions,
  getVarietyStats,
} from "../api/salesPerformanceApi";
import type { SalesPerformanceRouteState } from "../lib/salesPerformanceRouteState";
import type { VarietyStatsRouteState } from "../lib/varietyStatsRouteState";

export const salesPerformanceQueryKeys = {
  all: ["analytics", "sales-performance"] as const,
  report: (state: SalesPerformanceRouteState) =>
    [...salesPerformanceQueryKeys.all, "report", state] as const,
  varietyStats: (
    stats: VarietyStatsRouteState,
    list: SalesPerformanceRouteState,
  ) =>
    [
      ...salesPerformanceQueryKeys.all,
      "variety-stats",
      stats,
      list.auctionDateBasis,
      list.auctionAmount,
    ] as const,
  filterOptions: ["analytics", "sales-performance", "filter-options"] as const,
};

export function salesPerformanceQueryOptions(
  state: SalesPerformanceRouteState,
) {
  return queryOptions({
    queryKey: salesPerformanceQueryKeys.report(state),
    queryFn: ({ signal }) => getSalesPerformance(state, signal),
    placeholderData: keepPreviousData,
  });
}

export function varietyStatsQueryOptions(
  stats: VarietyStatsRouteState,
  list: SalesPerformanceRouteState,
) {
  return queryOptions({
    queryKey: salesPerformanceQueryKeys.varietyStats(stats, list),
    queryFn: ({ signal }) => getVarietyStats(stats, list, signal),
    placeholderData: keepPreviousData,
  });
}

export function salesPerformanceFilterOptionsQueryOptions() {
  return queryOptions({
    queryKey: salesPerformanceQueryKeys.filterOptions,
    queryFn: ({ signal }) => getSalesPerformanceFilterOptions(signal),
    staleTime: 5 * 60_000,
  });
}
