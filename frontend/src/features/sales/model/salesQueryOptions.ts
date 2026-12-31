import type { PaymentTargetType } from "@/entities/farm/types";
import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import {
  getAuctionFollowUp,
  getAuctionLotPosition,
  getAuctionLots,
  getAuctionLotSources,
  getAuctionProceeds,
  getAuctionProceedsPage,
  getAuctionSheetPage,
  getAuctionTrackingSummary,
  getBusinessPartnerPage,
  getBusinessPartnerOptions,
  getBusinessPartnerOption,
  getTargetPaymentHistoryPage,
  getSalesSlip,
  getSalesSlipPage,
  getSalesSlipPosition,
} from "../api/salesApi";
import type { AuctionSheetRef } from "../lib/auctionSheet";
import type {
  SalesRouteState,
  ProceedsRouteState,
} from "../lib/salesRouteParams";
import type {
  AuctionFilterState,
  BusinessPartnerFilterState,
  SalesFilterState,
} from "./types";
import { salesQueryKeys } from "./salesQueryKeys";

export function salesSlipPageQueryOptions(
  state: SalesRouteState<SalesFilterState>,
) {
  return queryOptions({
    queryKey: salesQueryKeys.slips.page(state.filters, state.page, state.size),
    queryFn: () => getSalesSlipPage(state.filters, state.page, state.size),
  });
}

/** The list waits for the position, so a failed lookup falls back to the first page at once. */
export function salesSlipPositionQueryOptions(salesSlipId: number) {
  return queryOptions({
    queryKey: salesQueryKeys.slips.position(salesSlipId),
    queryFn: ({ signal }) => getSalesSlipPosition(salesSlipId, signal),
    retry: false,
  });
}

export function salesSlipDetailQueryOptions(salesSlipId: number) {
  return queryOptions({
    queryKey: salesQueryKeys.slips.detail(salesSlipId),
    queryFn: () => getSalesSlip(salesSlipId),
  });
}

export function businessPartnerPageQueryOptions(
  state: SalesRouteState<BusinessPartnerFilterState>,
) {
  return queryOptions({
    queryKey: salesQueryKeys.partners.page(
      state.filters,
      state.page,
      state.size,
    ),
    queryFn: () =>
      getBusinessPartnerPage(state.filters, state.page, state.size),
  });
}

export function businessPartnerOptionsQueryOptions(
  keyword = "",
  page = 0,
  auctionHouse?: boolean,
  active?: boolean,
) {
  const normalized = keyword.trim();
  return queryOptions({
    queryKey: salesQueryKeys.partners.options(
      normalized,
      page,
      auctionHouse,
      active,
    ),
    queryFn: ({ signal }) =>
      getBusinessPartnerOptions(normalized, page, auctionHouse, active, signal),
  });
}

export function businessPartnerOptionQueryOptions(id: number) {
  return queryOptions({
    queryKey: salesQueryKeys.partners.option(id),
    queryFn: ({ signal }) => getBusinessPartnerOption(id, signal),
    staleTime: 30_000,
  });
}

/** Every auction house by name, the ones no longer used included. */
export function auctionHousesQueryOptions() {
  return queryOptions({
    queryKey: salesQueryKeys.partners.auctionHouses,
    queryFn: ({ signal }) =>
      getBusinessPartnerOptions("", 0, true, undefined, signal, 100),
    staleTime: 5 * 60_000,
  });
}

export function businessPartnerSearchQueryOptions(
  keyword = "",
  auctionHouse?: boolean,
  active?: boolean,
) {
  const normalized = keyword.trim();
  return infiniteQueryOptions({
    queryKey: salesQueryKeys.partners.searchOptions(
      normalized,
      auctionHouse,
      active,
    ),
    queryFn: ({ pageParam, signal }) =>
      getBusinessPartnerOptions(
        normalized,
        pageParam,
        auctionHouse,
        active,
        signal,
      ),
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.page + 1 < lastPage.totalPages ? lastPage.page + 1 : undefined,
  });
}

export function auctionLotPageQueryOptions(
  state: SalesRouteState<AuctionFilterState>,
) {
  return queryOptions({
    queryKey: salesQueryKeys.auction.lots(
      state.filters,
      state.page,
      state.size,
    ),
    queryFn: () => getAuctionLots(state.filters, state.page, state.size),
  });
}

export function auctionLotPositionQueryOptions(lotId: number) {
  return queryOptions({
    queryKey: salesQueryKeys.auction.position(lotId),
    queryFn: ({ signal }) => getAuctionLotPosition(lotId, signal),
    retry: false,
  });
}

export function auctionFollowUpQueryOptions(lotId: number) {
  return queryOptions({
    queryKey: salesQueryKeys.auction.followUp(lotId),
    queryFn: ({ signal }) => getAuctionFollowUp(lotId, signal),
  });
}

export function auctionSummaryQueryOptions() {
  return queryOptions({
    queryKey: salesQueryKeys.auction.summary,
    queryFn: getAuctionTrackingSummary,
  });
}

export function auctionProceedsPageQueryOptions(state: ProceedsRouteState) {
  return queryOptions({
    queryKey: salesQueryKeys.auction.proceedsPage(state.page, state.size),
    queryFn: ({ signal }) =>
      getAuctionProceedsPage(state.page, state.size, signal),
  });
}

export function auctionProceedsDetailQueryOptions(id: number) {
  return queryOptions({
    queryKey: salesQueryKeys.auction.proceedsDetail(id),
    queryFn: ({ signal }) => getAuctionProceeds(id, signal),
  });
}

export function targetPaymentHistoryPageQueryOptions(
  targetType: PaymentTargetType,
  targetId: number,
  page: number,
) {
  const size = 10;
  return queryOptions({
    queryKey: salesQueryKeys.payments.historyPage(
      targetType,
      targetId,
      page,
      size,
    ),
    queryFn: ({ signal }) =>
      getTargetPaymentHistoryPage(targetType, targetId, page, size, signal),
  });
}

/** The slip a lot was shipped on and the result sheet of each of its auctions. */
export function auctionLotSourcesQueryOptions(lotId: number) {
  return queryOptions({
    queryKey: salesQueryKeys.auction.sources(lotId),
    queryFn: ({ signal }) => getAuctionLotSources(lotId, signal),
    // Saving a lot waits for its queries; the photos must not hold that up with retries.
    retry: false,
  });
}

/** A page of a result sheet never changes once received. */
export function auctionSheetPageQueryOptions(
  sheet: AuctionSheetRef | undefined,
  page: number,
) {
  return queryOptions({
    queryKey: salesQueryKeys.collectedResults.sheetPage(
      sheet?.documentId,
      page,
    ),
    queryFn: ({ signal }) => getAuctionSheetPage(sheet!.resultId, page, signal),
    enabled: sheet != null,
    staleTime: Infinity,
    retry: false,
  });
}
