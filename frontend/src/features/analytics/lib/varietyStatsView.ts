import type { SalesType } from "./salesPerformanceRouteState";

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
