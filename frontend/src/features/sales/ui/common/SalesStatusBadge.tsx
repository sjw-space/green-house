import { salesDispatchLabel, salesPaymentLabel } from "../../lib/salesDisplay";
import type { SalesSlip } from "@/entities/farm/types";
import { StatusBadge, type StatusBadgeSize } from "@/shared/ui/StatusBadge";
import { auctionStageLabel, auctionStageTone } from "../../lib/auctionDisplay";

export function SalesSlipStatusBadge({
  size = "default",
  value,
  salesType,
}: {
  size?: StatusBadgeSize;
  value: string;
  salesType?: SalesSlip["salesType"];
}) {
  const tone =
    value === "미입금"
      ? "orange"
      : value === "작성중"
        ? "blue"
        : value === "취소"
          ? "gray"
          : "green";

  return (
    <StatusBadge size={size} tone={tone}>
      {salesDispatchLabel(salesPaymentLabel(value), salesType)}
    </StatusBadge>
  );
}

export function AuctionLotStageBadge({
  size = "default",
  stage,
}: {
  size?: StatusBadgeSize;
  stage: string;
}) {
  return (
    <StatusBadge size={size} tone={auctionStageTone(stage)}>
      {auctionStageLabel(stage)}
    </StatusBadge>
  );
}

/** 열린 검토가 있으면 단계와 별도로 확인 필요를 표시한다. */
export function AuctionLotReviewBadge({
  size = "default",
  count,
}: {
  size?: StatusBadgeSize;
  count: number;
}) {
  if (count === 0) return null;
  return (
    <StatusBadge size={size} tone="red">
      확인 필요{count > 1 ? ` ${count}` : ""}
    </StatusBadge>
  );
}
