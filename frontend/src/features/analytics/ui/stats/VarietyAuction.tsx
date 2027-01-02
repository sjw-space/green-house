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
import { wideTable } from "../tableClasses";
import { EmptyStats } from "./EmptyStats";

const NO_LOTS = "기간에 출하한 경매 품목이 없습니다.";
const UNSOLD_COLOR = CHART_COLORS.quiet;

export function VarietyAuctionRounds({
  auction,
}: {
  auction: VarietyAuctionStats;
}) {
  const lotCount = auction.total?.lotCount ?? 0;
  if (lotCount === 0) return <EmptyStats>{NO_LOTS}</EmptyStats>;
  const unsold = lotCount - (auction.total?.soldOutLotCount ?? 0);
  const rows = (auction.rounds ?? []).map((round) => ({
    label: `${round.round}번째`,
    count: round.soldOutLotCount ?? 0,
    color: SALES_TYPE_COLORS.AUCTION,
    average:
      round.averageUnitPrice == null
        ? "판매 없음"
        : formatWon(round.averageUnitPrice),
  }));
  if (unsold > 0)
    rows.push({
      label: "다 안 팔림",
      count: unsold,
      color: UNSOLD_COLOR,
      average: "-",
    });
  const longest = Math.max(1, ...rows.map((row) => row.count));

  return (
    <table className={wideTable.table}>
      <thead>
        <tr>
          <th scope="col" className={wideTable.noHead}>
            No.
          </th>
          <th scope="col" className={wideTable.nameHead}>
            회차
          </th>
          <th scope="col" className={cn(wideTable.nameHead, "w-2/5")}>
            다 팔린 품목
          </th>
          <th
            scope="col"
            className={cn(wideTable.numberHead, "whitespace-nowrap")}
          >
            그 회차 평균
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={row.label}>
            <td className={wideTable.no}>{index + 1}</td>
            <th
              scope="row"
              className={cn(wideTable.name, "font-normal whitespace-nowrap")}
            >
              {row.label}
            </th>
            <td className={wideTable.name}>
              <span className="flex items-center gap-2 whitespace-nowrap">
                <span
                  aria-hidden="true"
                  className="h-4 shrink-0 rounded-r-sm"
                  style={{
                    width: `calc((100% - 3rem) * ${row.count / longest})`,
                    background: row.color,
                  }}
                />
                {formatNumber(row.count)}개
              </span>
            </td>
            <td
              className={cn(
                wideTable.number,
                !row.average.endsWith("원") && "text-muted-foreground",
              )}
            >
              {row.average}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function VarietyAuctionHouses({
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
      <table className={wideTable.table}>
        <thead>
          <tr>
            <th scope="col" className={wideTable.noHead}>
              No.
            </th>
            <th scope="col" className={wideTable.nameHead}>
              경매장
            </th>
            {AUCTION_HOUSE_COLUMNS.map((column) => (
              <th
                key={column.label}
                scope="col"
                className={wideTable.numberHead}
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {houses.map((house, index) => {
            const summary = house.summary ?? {};
            return (
              <tr key={house.partnerId}>
                <td className={wideTable.no}>{index + 1}</td>
                <th scope="row" className={cn(wideTable.name, "font-semibold")}>
                  {house.partnerName}
                </th>
                {AUCTION_HOUSE_COLUMNS.map((column) => (
                  <td
                    key={column.label}
                    className={cn(
                      wideTable.number,
                      column.count?.(summary) === 0 && "text-muted-foreground",
                    )}
                  >
                    {column.value(summary)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="pt-1.5 text-meta break-keep text-muted-foreground">
        하나도 팔리지 않은 회차만 유찰로 셉니다. 확인 전 추정은 유찰에 넣지
        않습니다.
        {failuresMayBeMissing(from)
          ? " 결과지에 유찰을 적지 않는 경매장은 2026년 6월 8일 전 유찰이 남아 있지 않아 실제보다 적을 수 있습니다."
          : null}
      </p>
    </>
  );
}
