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

export type ConnectionChangePreview =
  components["schemas"]["ConnectionChangePreview"];
export type CollectedAuctionCorrection =
  components["schemas"]["CorrectCollectedAuctionResult"];
type CorrectionPreviewRequest =
  components["schemas"]["PreviewCollectedAuctionCorrection"];

/** 연결을 취소하면 바뀔 수량·금액, 또는 취소할 수 없는 이유. */
export function unlinkPreviewOptions(resultId: number, revision: number) {
  return queryOptions({
    queryKey: salesQueryKeys.collectedResults.unlinkPreview(resultId, revision),
    queryFn: ({ signal }) =>
      requestApi<ConnectionChangePreview>(
        `/auction-results/${resultId}/unlink/preview`,
        { signal },
      ),
    // 저장 직전의 값을 보여주므로 지난 계산을 다시 쓰지 않는다.
    gcTime: 0,
    staleTime: 0,
    retry: false,
  });
}

const TYPING_PAUSE_MS = 250;

/** 정정을 저장하면 바뀔 수량·금액. 입력하는 동안에는 마지막 값만 조회한다. */
export function correctionPreviewOptions(
  resultId: number,
  request: CorrectionPreviewRequest | undefined,
) {
  return queryOptions({
    queryKey: salesQueryKeys.collectedResults.correctionPreview(
      resultId,
      request,
    ),
    queryFn: async ({ signal }) => {
      await new Promise((resolve) => setTimeout(resolve, TYPING_PAUSE_MS));
      signal.throwIfAborted();
      return requestApi<ConnectionChangePreview>(
        `/auction-results/${resultId}/corrections/preview`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(request),
          signal,
        },
      );
    },
    enabled: request !== undefined,
    gcTime: 0,
    staleTime: 0,
    retry: false,
  });
}

export function correctCollectedAuctionResult(
  resultId: number,
  correction: CollectedAuctionCorrection,
) {
  return requestApi<CollectedAuctionReviewDetail>(
    `/auction-results/${resultId}/corrections`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(correction),
    },
  );
}

export function unlinkCollectedAuctionResult(
  resultId: number,
  request: components["schemas"]["UnlinkCollectedAuctionResult"],
) {
  return requestApi<CollectedAuctionReviewDetail>(
    `/auction-results/${resultId}/unlink`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
    },
  );
}
