import { queryOptions } from "@tanstack/react-query";
import { requestApi } from "@/shared/api/client";
import type { components } from "@/shared/api/generated/openapi";

import { salesQueryKeys } from "@/features/sales/model/salesQueryKeys";
export type CollectedAuctionReviewDetail =
  components["schemas"]["CollectedAuctionResultDetail"];
export type CollectedAuctionConfirmation =
  components["schemas"]["ConfirmCollectedAuctionResult"];

/** 매칭 창이 먼저 보여 줄 출하 품목: 연결된 품목, 추천, 후보, 이전 연결 순서. */
export function primaryReviewLotId(
  review: Pick<
    CollectedAuctionReviewDetail,
    "allocations" | "suggested" | "candidates" | "historicalLotId"
  >,
) {
  return (
    review.allocations?.[0]?.lotId ??
    review.suggested?.[0]?.lotId ??
    review.candidates?.[0]?.lotId ??
    review.historicalLotId
  );
}

export function collectedAuctionReviewOptions(resultId?: number | null) {
  return queryOptions({
    queryKey: salesQueryKeys.collectedResults.review(resultId),
    queryFn: ({ signal }) =>
      requestApi<CollectedAuctionReviewDetail>(`/auction-results/${resultId}`, {
        signal,
      }),
    enabled: resultId != null,
    refetchInterval: 30_000,
  });
}

export function confirmCollectedAuctionResult(
  resultId: number,
  confirmation: CollectedAuctionConfirmation,
) {
  return requestApi<CollectedAuctionReviewDetail>(
    `/auction-results/${resultId}/confirm`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(confirmation),
    },
  );
}
