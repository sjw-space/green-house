import type { ReactNode } from "react";
import {
  formatNumber,
  formatWon,
  SALES_TYPE_COLORS,
} from "../../lib/salesPerformanceView";
import {
  AUCTION_HOUSE_COLUMNS,
  failuresMayBeMissing,
} from "../../lib/varietyStatsView";
import type { VarietyAuctionStats } from "../../model/types";
import { EmptyStats } from "../stats/EmptyStats";

const NO_LOTS = "기간에 출하한 경매 품목이 없습니다.";

export function MobileVarietyAuctionRounds({
  auction,
}: {
  auction: VarietyAuctionStats;
}) {
  const lotCount = auction.total?.lotCount ?? 0;
  if (lotCount === 0) return <EmptyStats>{NO_LOTS}</EmptyStats>;
  const unsold = lotCount - (auction.total?.soldOutLotCount ?? 0);
  const rounds = auction.rounds ?? [];
  const longest = Math.max(
    unsold,
    ...rounds.map((round) => round.soldOutLotCount ?? 0),
  );

  return (
    <div className="flex flex-col gap-2">
      <ol className="flex flex-col gap-2">
        {rounds.map((round) => (
          <RoundRow
            key={round.round}
            label={`${round.round}번째${round.round === 1 ? " 경매" : ""}`}
            count={round.soldOutLotCount ?? 0}
            longest={longest}
            color={SALES_TYPE_COLORS.AUCTION}
          >
            {round.averageUnitPrice == null
              ? "판매 없음"
              : `평균 ${formatWon(round.averageUnitPrice)}`}
          </RoundRow>
        ))}
        {unsold > 0 ? (
          <RoundRow
            label="다 안 팔림"
            count={unsold}
            longest={longest}
            color="#b9c4bb"
          />
        ) : null}
      </ol>
      <p className="text-xs leading-relaxed text-muted-foreground">
        출하 품목 {formatNumber(lotCount)}개가 몇 번째 경매에서 다
        팔렸는지입니다. 평균은 그 회차에 팔린 단가입니다.
      </p>
    </div>
  );
}

function RoundRow({
  label,
  count,
  longest,
  color,
  children,
}: {
  label: string;
  count: number;
  longest: number;
  color: string;
  children?: ReactNode;
}) {
  return (
    <li className="flex items-center gap-2.5 text-xs tabular-nums">
      <span className="w-17 shrink-0 font-semibold whitespace-nowrap">
        {label}
      </span>
      <span className="flex min-w-0 flex-1 items-center gap-1.5">
        <span
          aria-hidden="true"
          className="block h-4 rounded-r-sm"
          style={{
            width: `${(count / Math.max(longest, 1)) * 80}%`,
            background: color,
          }}
        />
        <span>{formatNumber(count)}개</span>
      </span>
      <span className="shrink-0 text-right">{children}</span>
    </li>
  );
}

export function MobileVarietyAuctionHouses({
  auction,
  from,
}: {
  auction: VarietyAuctionStats;
  from: string | undefined;
}) {
  const houses = auction.houses ?? [];
  if (houses.length === 0) return <EmptyStats>{NO_LOTS}</EmptyStats>;

  return (
    <div className="flex flex-col gap-2">
      <ul>
        {houses.map((house) => (
          <li
            key={house.partnerId}
            className="border-t border-border-subtle py-2.5 first:border-t-0 first:pt-0"
          >
            <h3 className="text-sm font-bold">{house.partnerName}</h3>
            <dl className="mt-1 grid grid-cols-2 gap-x-4 gap-y-1 text-xs tabular-nums">
              {AUCTION_HOUSE_COLUMNS.map((column) => (
                <div key={column.label} className="flex justify-between gap-2">
                  <dt className="text-foreground-subtle">{column.label}</dt>
                  <dd className="font-semibold">
                    {column.value(house.summary ?? {})}
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
      <p className="text-xs leading-relaxed text-muted-foreground">
        하나도 팔리지 않은 회차만 유찰로 셉니다. 확인 전 추정은 유찰에 넣지
        않습니다.
        {failuresMayBeMissing(from)
          ? " 결과지에 유찰을 적지 않는 경매장은 2026년 6월 8일 전 유찰이 남아 있지 않아 실제보다 적을 수 있습니다."
          : null}
      </p>
    </div>
  );
}
