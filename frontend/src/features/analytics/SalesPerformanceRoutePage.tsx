import {
  dehydrate,
  HydrationBoundary,
  QueryClient,
} from "@tanstack/react-query";
import {
  createServerSearchParamReader,
  readSalesPerformanceRouteState,
} from "./lib/salesPerformanceRouteState";
import { readVarietyStatsRouteState } from "./lib/varietyStatsRouteState";
import {
  salesPerformanceFilterOptionsQueryOptions,
  salesPerformanceQueryOptions,
  varietyStatsQueryOptions,
} from "./model/salesPerformanceQueryOptions";
import { SalesPerformancePage } from "./ui/SalesPerformancePage";

export async function SalesPerformanceRoutePage({
  resolvedSearchParams,
}: {
  resolvedSearchParams: Record<string, string | string[] | undefined>;
}) {
  const params = createServerSearchParamReader(resolvedSearchParams);
  const state = readSalesPerformanceRouteState(params);
  const stats = readVarietyStatsRouteState(params);
  const queryClient = new QueryClient();
  await (stats
    ? queryClient.prefetchQuery(varietyStatsQueryOptions(stats, state))
    : Promise.all([
        queryClient.prefetchQuery(salesPerformanceQueryOptions(state)),
        queryClient.prefetchQuery(salesPerformanceFilterOptionsQueryOptions()),
      ]));
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <SalesPerformancePage />
    </HydrationBoundary>
  );
}
