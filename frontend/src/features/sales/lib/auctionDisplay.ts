import type {
  AuctionLotReview,
  AuctionLotReviewType,
  AuctionLotStage,
} from "@/entities/farm/types";

const stageLabels: Record<AuctionLotStage, string> = {
  AWAITING_AUCTION: "경매 대기",
  REAUCTION_WAITING: "재경매 대기",
  RETURN_PENDING: "반환 대기",
  CLOSED: "종결",
};

const stageTones: Record<AuctionLotStage, "blue" | "orange" | "green"> = {
  AWAITING_AUCTION: "blue",
  REAUCTION_WAITING: "orange",
  RETURN_PENDING: "orange",
  CLOSED: "green",
};

const reviewTypeLabels: Record<AuctionLotReviewType, string> = {
  QUANTITY_MISMATCH: "수량 불일치",
  RESULT_INSPECTION: "결과 확인",
  INFERRED_RETURN: "반환 추정",
  WINDOW_EXPIRED: "경매 기간 만료",
  MANUAL_REVIEW: "수동 확인",
};

const attemptStatusLabels: Record<string, string> = {
  SOLD: "낙찰",
  FAILED: "유찰",
  PARTIALLY_SOLD: "부분 낙찰",
  RETURN_INFERRED: "반환 추정",
};

export const auctionStageOptions = Object.entries(stageLabels) as Array<
  [AuctionLotStage, string]
>;

export function isAuctionLotStage(value: unknown): value is AuctionLotStage {
  return typeof value === "string" && Object.hasOwn(stageLabels, value);
}

/** 전표 요약처럼 단계가 문자열로 오는 응답도 같은 표시를 쓴다. 알 수 없는 값은 그대로 보여 준다. */
export function auctionStageLabel(stage: string) {
  return isAuctionLotStage(stage) ? stageLabels[stage] : stage;
}

export function auctionStageTone(stage: string) {
  return isAuctionLotStage(stage) ? stageTones[stage] : "gray";
}

export function auctionReviewLabel(
  review: Pick<AuctionLotReview, "reviewType">,
) {
  return reviewTypeLabels[review.reviewType] ?? review.reviewType;
}

/**
 * What to check for a review. The reason stored for an expired window guesses a return, but all
 * that is known is that the remainder has no sale recorded.
 */
export function auctionReviewDescription(
  review: Pick<AuctionLotReview, "reviewType" | "reason">,
) {
  return review.reviewType === "WINDOW_EXPIRED"
    ? "반환 또는 정산 누락 여부 확인"
    : review.reason;
}

export function auctionAttemptStatusLabel(status: string) {
  return attemptStatusLabels[status] ?? status;
}

export const followUpLabels: Record<
  import("../api/types").AuctionFollowUpMethod,
  string
> = {
  REAUCTION: "재경매",
  FARM_RETURN: "농장 반환",
  AUCTION_DISPOSAL: "경매장 처리",
};
