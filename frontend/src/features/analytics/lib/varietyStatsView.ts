import type { VarietyAuctionSummary, VarietyStats } from "../model/types";
import type { SalesType } from "./salesPerformanceRouteState";
import { formatNumber } from "./salesPerformanceView";
import {
  UNSPECIFIED_SPEC,
  type VarietyStatsRouteState,
} from "./varietyStatsRouteState";

/** 비율을 정수 퍼센트로 쓴다. 전부가 아니면 100%로, 하나라도 있으면 0%로 올리거나 내리지 않는다. */
export function wholePercent(count: number, total: number) {
  if (total <= 0) return "-";
  const percent = Math.round((count / total) * 100);
  if (count < total && percent === 100) return "99%";
  if (count > 0 && percent === 0) return "1%";
  return `${percent}%`;
}

/** 전체 평균 단가와의 차이. 예: "+7%", "-3%", "0%". */
export function priceDifference(price: number, average: number | null) {
  if (!average) return "";
  const percent = Math.round((price / average - 1) * 100);
  return `${percent > 0 ? "+" : ""}${percent === 0 ? 0 : percent}%`;
}

/** 월요일 날짜를 짧게 쓴다. 해가 바뀌는 기간이면 연도를 붙인다. */
export function weekLabel(weekStart: string, withYear: boolean) {
  const [year, month, day] = weekStart.split("-").map(Number);
  return withYear ? `${year % 100}.${month}.${day}` : `${month}/${day}`;
}

export function weekRangeLabel(weekStart: string) {
  const start = new Date(`${weekStart}T00:00:00Z`);
  const end = new Date(start.getTime() + 6 * 86_400_000);
  const label = (date: Date) =>
    `${date.getUTCMonth() + 1}월 ${date.getUTCDate()}일`;
  return `${start.getUTCFullYear()}년 ${label(start)} ~ ${label(end)}`;
}

type PriceRange = { minUnitPrice?: number; maxUnitPrice?: number };

/** 거래처별 단가를 한 축에 놓는 위치(0~100). 모든 단가가 같으면 가운데다. */
export function priceScale(rows: readonly PriceRange[]) {
  const low = Math.min(...rows.map((row) => row.minUnitPrice ?? 0));
  const high = Math.max(...rows.map((row) => row.maxUnitPrice ?? 0));
  return (price: number) =>
    high <= low
      ? 50
      : Math.min(Math.max(((price - low) / (high - low)) * 100, 0), 100);
}

/**
 * 유찰 추정 기록이 시작된 출하일. 그 전에는 결과지에 유찰을 적는 경매장의 유찰만 남아 있다.
 */
const FAILURE_RECORD_START = "2026-06-08";

export function failuresMayBeMissing(from: string | undefined) {
  return Boolean(from && from < FAILURE_RECORD_START);
}

/** 판매 유형별 값을 이어 쓴다. 판매가 없는 유형은 뺀다. */
export function bySalesTypeNote(
  labels: Record<SalesType, string>,
  values: { DIRECT: string | null; AUCTION: string | null },
) {
  return (["DIRECT", "AUCTION"] as const)
    .flatMap((type) =>
      values[type] === null ? [] : [`${labels[type]} ${values[type]}`],
    )
    .join(" · ");
}

/** 경매장별 유찰 표의 열. */
export const AUCTION_HOUSE_COLUMNS: {
  label: string;
  value: (summary: VarietyAuctionSummary) => string;
  /** 0이면 흐리게 쓸 수 있는 건수. */
  count?: (summary: VarietyAuctionSummary) => number | undefined;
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
    count: (summary) => summary.failedLotCount,
  },
  {
    label: "유찰",
    value: (summary) => `${formatNumber(summary.failedRoundCount)}번`,
    count: (summary) => summary.failedRoundCount,
  },
  {
    label: "일부만 팔림",
    value: (summary) => `${formatNumber(summary.partiallySoldRoundCount)}번`,
    count: (summary) => summary.partiallySoldRoundCount,
  },
  {
    label: "확인 전 추정",
    value: (summary) =>
      `${formatNumber(summary.unconfirmedFailureRoundCount)}번`,
    count: (summary) => summary.unconfirmedFailureRoundCount,
  },
  {
    label: "팔리기까지",
    value: (summary) =>
      summary.averageDaysToSellOut == null
        ? "-"
        : `${summary.averageDaysToSellOut}일`,
  },
];

/** 규격·판매처 선택지. 기간을 바꿔 판매가 없어진 선택도 고른 것으로 보이게 남긴다. */
export function varietyStatsChoices(
  stats: VarietyStatsRouteState,
  data: VarietyStats | undefined,
) {
  const specs = (data?.specOptions ?? []).map(
    (option) => option.spec || UNSPECIFIED_SPEC,
  );
  const partners = (data?.partnerOptions ?? []).map((option) => ({
    id: String(option.partnerId),
    name: option.partnerName ?? "",
  }));
  if (stats.spec && !specs.includes(stats.spec)) specs.push(stats.spec);
  if (
    stats.partnerId &&
    !partners.some((partner) => partner.id === stats.partnerId)
  )
    partners.push({ id: stats.partnerId, name: "기간에 판매 없는 거래처" });
  return { specs, partners };
}
