import { useQueryClient } from "@tanstack/react-query";
import { salesQueryKeys } from "../../model/salesQueryKeys";
import {
  collectedAuctionReviewOptions,
  type CollectedAuctionReviewDetail,
} from "./collectedAuctionReviewQueries";

/** 결과 한 줄이 바뀐 뒤 그 줄과, 연결로 함께 바뀌는 목록·출하 품목·전표를 새로 읽는다. */
export function useCollectedReviewSync() {
  const client = useQueryClient();
  /** 저장 응답이 없으면 그 줄도 서버에서 다시 읽는다. */
  return (
    resultId: number | null | undefined,
    saved?: CollectedAuctionReviewDetail,
  ) => {
    const { queryKey } = collectedAuctionReviewOptions(resultId);
    if (saved) client.setQueryData(queryKey, saved);
    else void client.invalidateQueries({ queryKey });
    for (const key of [
      salesQueryKeys.collectedResults.groups,
      salesQueryKeys.collectedResults.rows,
      salesQueryKeys.auction.all,
      salesQueryKeys.slips.all,
    ])
      void client.invalidateQueries({ queryKey: key });
  };
}
