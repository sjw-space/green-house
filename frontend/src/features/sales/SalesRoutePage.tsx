import {
  dehydrate,
  HydrationBoundary,
  QueryClient,
  type FetchQueryOptions,
  type QueryKey,
} from "@tanstack/react-query";
import { hasFilterConditions } from "@/shared/ui/listFilterBadges";
import { opensOnRowPage, pageOfPosition } from "./lib/requestedListPage";
import {
  createServerSearchParamReader,
  readAuctionRouteState,
  readBusinessPartnerRouteState,
  readCreateSlip,
  readSalesRouteState,
  readProceedsRouteState,
  type SelectableRouteState,
} from "./lib/salesRouteParams";
import {
  auctionLotPageQueryOptions,
  auctionLotPositionQueryOptions,
  auctionProceedsPageQueryOptions,
  auctionProceedsDetailQueryOptions,
  auctionSummaryQueryOptions,
  businessPartnerOptionsQueryOptions,
  businessPartnerPageQueryOptions,
  salesSlipDetailQueryOptions,
  salesSlipPageQueryOptions,
  salesSlipPositionQueryOptions,
} from "./model/salesQueryOptions";
import type { SalesTab } from "./model/types";
import { SalesAuctionResultsPage } from "./ui/SalesAuctionResultsPage";
import { SalesAuctionPage } from "./ui/SalesAuctionPage";
import { SalesPartnersPage } from "./ui/SalesPartnersPage";
import { SalesSettlementPage } from "./ui/SalesSettlementPage";
import { SalesPaymentsPage } from "./ui/SalesPaymentsPage";
import { SalesSlipsPage } from "./ui/SalesSlipsPage";

/** The page of the URL, or the one holding the row when a link names the row alone. */
async function listPageToOpen<
  Filters extends Record<string, string | boolean>,
  Key extends QueryKey,
>(
  queryClient: QueryClient,
  routeState: SelectableRouteState<Filters>,
  selectedId: number | null,
  positionQuery: (
    id: number,
  ) => FetchQueryOptions<
    { position: number },
    Error,
    { position: number },
    Key
  >,
) {
  const { pageInUrl, page, size } = routeState;
  const filtered = hasFilterConditions(routeState.filters);
  if (
    selectedId == null ||
    !opensOnRowPage({ selectedId, pageInUrl, filtered })
  )
    return page;
  const query = positionQuery(selectedId);
  await queryClient.prefetchQuery(query);
  const found = queryClient.getQueryData<{ position: number }>(query.queryKey);
  return found ? pageOfPosition(found.position, size) : page;
}

export async function SalesRoutePage({
  activeTab,
  resolvedSearchParams,
}: {
  activeTab: SalesTab;
  resolvedSearchParams: Record<string, string | string[] | undefined>;
}) {
  const reader = createServerSearchParamReader(resolvedSearchParams);
  const queryClient = new QueryClient();

  switch (activeTab) {
    case "slips": {
      const routeState = readSalesRouteState(reader);
      await Promise.all([
        listPageToOpen(
          queryClient,
          routeState,
          routeState.selectedSlipId,
          salesSlipPositionQueryOptions,
        ).then((page) =>
          queryClient.prefetchQuery(
            salesSlipPageQueryOptions({ ...routeState, page }),
          ),
        ),
        queryClient.prefetchQuery(businessPartnerOptionsQueryOptions()),
        ...(routeState.selectedSlipId == null
          ? []
          : [
              queryClient.prefetchQuery(
                salesSlipDetailQueryOptions(routeState.selectedSlipId),
              ),
            ]),
      ]);
      return (
        <HydrationBoundary state={dehydrate(queryClient)}>
          <SalesSlipsPage initialShowCreateSlip={readCreateSlip(reader)} />
        </HydrationBoundary>
      );
    }
    case "auction": {
      const routeState = readAuctionRouteState(reader);
      await Promise.all([
        listPageToOpen(
          queryClient,
          routeState,
          routeState.selectedLotId,
          auctionLotPositionQueryOptions,
        ).then((page) =>
          queryClient.prefetchQuery(
            auctionLotPageQueryOptions({ ...routeState, page }),
          ),
        ),
        queryClient.prefetchQuery(auctionSummaryQueryOptions()),
      ]);
      return (
        <HydrationBoundary state={dehydrate(queryClient)}>
          <SalesAuctionPage />
        </HydrationBoundary>
      );
    }
    case "auction-results":
      return <SalesAuctionResultsPage />;
    case "payments":
      return <SalesPaymentsPage />;
    case "settlement": {
      const state = readProceedsRouteState(reader);
      await Promise.all([
        queryClient.prefetchQuery(auctionProceedsPageQueryOptions(state)),
        ...(state.selectedProceedsId == null
          ? []
          : [
              queryClient.prefetchQuery(
                auctionProceedsDetailQueryOptions(state.selectedProceedsId),
              ),
            ]),
      ]);
      return (
        <HydrationBoundary state={dehydrate(queryClient)}>
          <SalesSettlementPage />
        </HydrationBoundary>
      );
    }
    case "partners": {
      await queryClient.prefetchQuery(
        businessPartnerPageQueryOptions(readBusinessPartnerRouteState(reader)),
      );
      return (
        <HydrationBoundary state={dehydrate(queryClient)}>
          <SalesPartnersPage />
        </HydrationBoundary>
      );
    }
  }
}
