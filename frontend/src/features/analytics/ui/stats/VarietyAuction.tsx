import type { ReactNode } from "react";
import { formatNumber, formatWon } from "../../lib/salesPerformanceView";
import { failuresMayBeMissing, wholePercent } from "../../lib/varietyStatsView";
import type {
  VarietyAuctionStats,
  VarietyAuctionSummary,
} from "../../model/types";
import { SALES_TYPE_COLORS } from "../SalesPerformanceSummary";
import { EmptyStats } from "./EmptyStats";

const NO_LOTS = "기간에 출하한 경매 품목이 없습니다.";

export function VarietyAuctionRounds({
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
    <div className="flex flex-col gap-2 fit-screen:min-h-0 fit-screen:flex-1">
      <ol className="flex flex-col gap-2 fit-screen:min-h-0 fit-screen:overflow-y-auto">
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

const HOUSE_COLUMNS: {
  label: string;
  value: (summary: VarietyAuctionSummary) => string;
}[] = [
  {
    label: "출하 품목",
    value: (summary) => formatNumber(summary.lotCount),
  },
  {
    label: "1번째에 다 팔림",
    value: (summary) =>
      summary.resultLotCount
        ? `${formatNumber(summary.firstRoundSoldOutLotCount)} (${wholePercent(
            summary.firstRoundSoldOutLotCount ?? 0,
            summary.resultLotCount,
          )})`
        : "-",
  },
  {
    label: "유찰된 품목",
    value: (summary) => formatNumber(summary.failedLotCount),
  },
  {
    label: "유찰",
    value: (summary) => `${formatNumber(summary.failedRoundCount)}번`,
  },
  {
    label: "일부만 팔림",
    value: (summary) => `${formatNumber(summary.partiallySoldRoundCount)}번`,
  },
  {
    label: "확인 전 추정",
    value: (summary) =>
      `${formatNumber(summary.unconfirmedFailureRoundCount)}번`,
  },
  {
    label: "팔리기까지",
    value: (summary) =>
      summary.averageDaysToSellOut == null
        ? "-"
        : `${summary.averageDaysToSellOut}일`,
  },
];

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
    <div className="flex flex-col gap-2 fit-screen:min-h-0 fit-screen:flex-1">
      <div className="rounded-md border border-border-subtle max-lg:hidden fit-screen:min-h-0 fit-screen:overflow-y-auto">
        <table className="w-full border-separate border-spacing-0 text-xs tabular-nums">
          <thead className="sticky top-0 bg-muted text-foreground-subtle">
            <tr>
              <th scope="col" className="px-2.5 py-2 text-left font-semibold">
                경매장
              </th>
              {HOUSE_COLUMNS.map((column) => (
                <th
                  key={column.label}
                  scope="col"
                  className="px-2.5 py-2 text-right font-semibold whitespace-nowrap"
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {houses.map((house) => (
              <tr key={house.partnerId}>
                <th
                  scope="row"
                  className="border-t border-border-subtle px-2.5 py-1.5 text-left font-semibold"
                >
                  {house.partnerName}
                </th>
                {HOUSE_COLUMNS.map((column) => (
                  <td
                    key={column.label}
                    className="border-t border-border-subtle px-2.5 py-1.5 text-right whitespace-nowrap"
                  >
                    {column.value(house.summary ?? {})}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="lg:hidden">
        {houses.map((house) => (
          <li
            key={house.partnerId}
            className="border-t border-border-subtle py-2.5 first:border-t-0 first:pt-0"
          >
            <h3 className="text-sm font-bold">{house.partnerName}</h3>
            <dl className="mt-1 grid grid-cols-2 gap-x-4 gap-y-1 text-xs tabular-nums">
              {HOUSE_COLUMNS.map((column) => (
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
