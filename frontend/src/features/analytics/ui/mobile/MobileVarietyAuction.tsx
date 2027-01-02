import { cn } from "@/shared/lib/cn";
import { CHART_COLORS } from "@/shared/config/colors";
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
import {
  phoneStatsNoteClass,
  phoneStatsNumberClass as number,
  phoneStatsTableClass,
} from "./phoneStatsTable";

const NO_LOTS = "기간에 출하한 경매 품목이 없습니다.";

export function MobileVarietyAuctionRounds({
  auction,
}: {
  auction: VarietyAuctionStats;
}) {
  const lotCount = auction.total?.lotCount ?? 0;
  if (lotCount === 0) return <EmptyStats>{NO_LOTS}</EmptyStats>;
  const unsold = lotCount - (auction.total?.soldOutLotCount ?? 0);
  const rounds = (auction.rounds ?? []).map((round) => ({
    label: `${round.round}번째`,
    count: round.soldOutLotCount ?? 0,
    average: round.averageUnitPrice,
    color: SALES_TYPE_COLORS.AUCTION,
  }));
  if (unsold > 0)
    rounds.push({
      label: "다 안 팔림",
      count: unsold,
      average: undefined,
      color: CHART_COLORS.quiet,
    });
  const longest = Math.max(1, ...rounds.map((round) => round.count));

  return (
    <table className={phoneStatsTableClass}>
      <thead>
        <tr>
          <th scope="col" className="w-24 pl-3 text-left">
            회차
          </th>
          <th scope="col" className="px-0 text-left">
            다 팔린 품목
          </th>
          <th scope="col" className={cn(number, "w-26")}>
            그 회차 평균
          </th>
        </tr>
      </thead>
      <tbody>
        {rounds.map((round) => (
          <tr key={round.label}>
            <th scope="row" className="pl-3 text-left font-normal">
              {round.label}
            </th>
            <td className="px-0">
              <span className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="block h-3"
                  style={{
                    width: `${(round.count / longest) * 70}%`,
                    background: round.color,
                  }}
                />
                <span className="whitespace-nowrap">
                  {formatNumber(round.count)}개
                </span>
              </span>
            </td>
            <td className={number}>{formatWon(round.average)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** One column for each auction house: there are few of them and seven figures. */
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
    <>
      <div className="overflow-x-auto">
        <table
          className={cn(phoneStatsTableClass, "w-auto min-w-full table-auto")}
        >
          <thead>
            <tr>
              <td className="sticky left-0 bg-white" />
              {houses.map((house) => (
                <th
                  key={house.partnerId}
                  scope="col"
                  className={cn(number, "pl-3 whitespace-nowrap")}
                >
                  {house.partnerName}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {AUCTION_HOUSE_COLUMNS.map((column) => (
              <tr key={column.label}>
                <th
                  scope="row"
                  className="sticky left-0 bg-white pl-3 text-left text-sm font-normal whitespace-nowrap text-muted-foreground"
                >
                  {column.label}
                </th>
                {houses.map((house) => (
                  <td
                    key={house.partnerId}
                    className={cn(
                      number,
                      "pl-3 font-semibold whitespace-nowrap",
                      column.count?.(house.summary ?? {}) === 0 &&
                        "font-normal text-muted-foreground",
                    )}
                  >
                    {column.value(house.summary ?? {})}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={phoneStatsNoteClass}>
        하나도 팔리지 않은 회차만 유찰로 셉니다. 확인 전 추정은 유찰에 넣지
        않습니다.
        {failuresMayBeMissing(from)
          ? " 결과지에 유찰을 적지 않는 경매장은 2026년 6월 8일 전 유찰이 남아 있지 않아 실제보다 적을 수 있습니다."
          : null}
      </p>
    </>
  );
}
