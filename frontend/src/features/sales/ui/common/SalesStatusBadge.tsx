import { salesDispatchLabel, salesPaymentLabel } from "../../lib/salesDisplay";
import type { SalesSlip } from "@/entities/farm/types";
import { StatusBadge } from "@/shared/ui/StatusBadge";
import { auctionStageLabel, auctionStageTone } from "../../lib/auctionDisplay";

export function SalesSlipStatusBadge({
  value,
  salesType,
}: {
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
    <StatusBadge tone={tone}>
      {salesDispatchLabel(salesPaymentLabel(value), salesType)}
    </StatusBadge>
  );
}

export function AuctionLotStageBadge({ stage }: { stage: string }) {
  return (
    <StatusBadge tone={auctionStageTone(stage)}>
      {auctionStageLabel(stage)}
    </StatusBadge>
  );
}

/** 열린 검토가 있으면 단계와 별도로 확인 필요를 표시한다. */
export function AuctionLotReviewBadge({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <StatusBadge tone="red">
      확인 필요{count > 1 ? ` ${count}` : ""}
    </StatusBadge>
  );
}
