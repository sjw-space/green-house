import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import {
  getSalesPerformance,
  getSalesPerformanceFilterOptions,
} from "../api/salesPerformanceApi";
import type { SalesPerformanceRouteState } from "../lib/salesPerformanceRouteState";

export const salesPerformanceQueryKeys = {
  all: ["analytics", "sales-performance"] as const,
  report: (state: SalesPerformanceRouteState) =>
    [...salesPerformanceQueryKeys.all, "report", state] as const,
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

export function salesPerformanceFilterOptionsQueryOptions() {
  return queryOptions({
    queryKey: salesPerformanceQueryKeys.filterOptions,
    queryFn: ({ signal }) => getSalesPerformanceFilterOptions(signal),
    staleTime: 5 * 60_000,
  });
}
