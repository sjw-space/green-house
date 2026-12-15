import {
  dehydrate,
  HydrationBoundary,
  QueryClient,
} from "@tanstack/react-query";
import {
  createServerSearchParamReader,
  readSalesPerformanceRouteState,
} from "./lib/salesPerformanceRouteState";
import {
  salesPerformanceFilterOptionsQueryOptions,
  salesPerformanceQueryOptions,
} from "./model/salesPerformanceQueryOptions";
import { SalesPerformancePage } from "./ui/SalesPerformancePage";

export async function SalesPerformanceRoutePage({
  resolvedSearchParams,
}: {
  resolvedSearchParams: Record<string, string | string[] | undefined>;
}) {
  const state = readSalesPerformanceRouteState(
    createServerSearchParamReader(resolvedSearchParams),
  );
  const queryClient = new QueryClient();
  await Promise.all([
    queryClient.prefetchQuery(salesPerformanceQueryOptions(state)),
    queryClient.prefetchQuery(salesPerformanceFilterOptionsQueryOptions()),
  ]);
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <SalesPerformancePage />
    </HydrationBoundary>
  );
}
