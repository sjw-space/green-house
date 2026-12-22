import type {
  SalesPerformanceGroupBy,
  SalesType,
} from "./salesPerformanceRouteState";

/** 화면 표시용 행. API 응답의 행·소계와 같은 모양만 요구한다. */
export type SalesPerformanceViewRow = {
  month?: string | null;
  varietyId?: number | null;
  varietyName?: string | null;
  genus?: string | null;
  spec?: string | null;
  partnerId?: number | null;
  partnerName?: string | null;
  salesType?: SalesType | null;
  amount?: number;
  quantity?: number;
  slipCount?: number;
  averageUnitPrice?: number | null;
  partialPeriod?: boolean;
};

export type ChartMetric = "AMOUNT" | "QUANTITY" | "AVERAGE_UNIT_PRICE";

export const GROUP_BY_LABELS: Record<SalesPerformanceGroupBy, string> = {
  MONTH: "월",
  VARIETY: "품종",
  GENUS: "속",
  GENUS_SPEC: "속+규격",
  PARTNER: "거래처",
  SALES_TYPE: "판매 유형",
};

export const SALES_TYPE_LABELS: Record<SalesType, string> = {
  DIRECT: "일반",
  AUCTION: "경매",
};

export const CHART_METRIC_LABELS: Record<ChartMetric, string> = {
  AMOUNT: "매출",
  QUANTITY: "수량",
  AVERAGE_UNIT_PRICE: "평균 단가",
};

export const UNSPECIFIED_LABEL = "미기재";

const GROUP_NOTES: Record<SalesPerformanceGroupBy, string> = {
  MONTH: "",
  VARIETY: "품종 이름은 현재 품종 관리 이름입니다.",
  GENUS: "",
  GENUS_SPEC:
    "속은 매출 순, 규격은 숫자 → 대·상·중·하 → 보·소 순 · 단위 없는 숫자는 카틀레야=송이, 그 외=대",
  PARTNER: "",
  SALES_TYPE: "",
};

/** 표 위 보조 문구: 묶는 기준의 읽는 법과 경매 날짜 기준. */
export function reportNote(
  groupBy: SalesPerformanceGroupBy,
  auctionDateBasis: string | undefined,
) {
  const dateNote =
    auctionDateBasis === "AUCTION"
      ? "날짜: 일반=판매일, 경매=낙찰일"
      : "날짜: 일반=판매일, 경매=출하일";
  return [GROUP_NOTES[groupBy], dateNote].filter(Boolean).join(" · ");
}

export function genusLabel(genus: string | null | undefined) {
  return genus || `속 ${UNSPECIFIED_LABEL}`;
}

export function specLabel(spec: string | null | undefined) {
  return spec || UNSPECIFIED_LABEL;
}

/** 행 이름. {@code spansYears}가 참이면 월 앞에 연도를 붙인다. */
export function rowLabel(
  row: SalesPerformanceViewRow,
  groupBy: SalesPerformanceGroupBy,
  spansYears = false,
) {
  switch (groupBy) {
    case "MONTH":
      return monthLabel(row.month ?? "", spansYears);
    case "VARIETY":
      return row.varietyName || "품종 미연결";
    case "GENUS":
      return genusLabel(row.genus);
    case "GENUS_SPEC":
      return specLabel(row.spec);
    case "PARTNER":
      return row.partnerName || "거래처 미확인";
    case "SALES_TYPE":
      return row.salesType ? SALES_TYPE_LABELS[row.salesType] : "";
  }
}

export function monthLabel(month: string, withYear: boolean) {
  const [year, value] = month.split("-");
  if (!year || !value) return month;
  return withYear ? `${year}년 ${Number(value)}월` : `${Number(value)}월`;
}

export function spansMultipleYears(from: string, to: string) {
  return from.slice(0, 4) !== to.slice(0, 4);
}

export function isUnspecifiedRow(
  row: SalesPerformanceViewRow,
  groupBy: SalesPerformanceGroupBy,
) {
  switch (groupBy) {
    case "VARIETY":
      return !row.varietyName;
    case "GENUS":
      return !row.genus;
    case "GENUS_SPEC":
      return !row.spec;
    case "PARTNER":
      return !row.partnerName;
    default:
      return false;
  }
}

export function metricValue(
  row: SalesPerformanceViewRow,
  metric: ChartMetric,
): number {
  switch (metric) {
    case "AMOUNT":
      return row.amount ?? 0;
    case "QUANTITY":
      return row.quantity ?? 0;
    case "AVERAGE_UNIT_PRICE":
      return row.averageUnitPrice ?? 0;
  }
}

/** 순위 차트 대상. 월 기준이 아니면 지표 값이 큰 순서로 상위 {@code limit}개다. */
export function rankedRows<Row extends SalesPerformanceViewRow>(
  rows: readonly Row[],
  metric: ChartMetric,
  limit = 10,
): Row[] {
  return rows
    .filter((row) => metricValue(row, metric) > 0)
    .map((row, index) => ({ row, index }))
    .sort(
      (left, right) =>
        metricValue(right.row, metric) - metricValue(left.row, metric) ||
        left.index - right.index,
    )
    .slice(0, limit)
    .map(({ row }) => row);
}

export type GenusSection<Row extends SalesPerformanceViewRow> = {
  genus: string | null;
  subtotal: Row | null;
  rows: Row[];
};

/** 속+규격 행을 응답 순서대로 속별로 묶고 서버 소계를 붙인다. */
export function groupRowsByGenus<Row extends SalesPerformanceViewRow>(
  rows: readonly Row[],
  subtotals: readonly Row[],
): GenusSection<Row>[] {
  const sections: GenusSection<Row>[] = [];
  for (const row of rows) {
    const genus = row.genus ?? null;
    let section = sections.find((candidate) => candidate.genus === genus);
    if (!section) {
      section = {
        genus,
        subtotal:
          subtotals.find((subtotal) => (subtotal.genus ?? null) === genus) ??
          null,
        rows: [],
      };
      sections.push(section);
    }
    section.rows.push(row);
  }
  return sections;
}

export function shareOf(amount: number | undefined, total: number) {
  if (!total || !amount) return 0;
  return amount / total;
}

const numberFormat = new Intl.NumberFormat("ko-KR");

export function formatNumber(value: number | null | undefined) {
  return value == null ? "-" : numberFormat.format(value);
}

export function formatWon(value: number | null | undefined) {
  return value == null ? "-" : `${numberFormat.format(value)}원`;
}

/** 차트·보조 문구용 짧은 금액. 1억 2,345만 형식이며 만 원 미만은 반올림한다. */
export function formatCompactWon(value: number) {
  const sign = value < 0 ? "-" : "";
  const manwon = Math.round(Math.abs(value) / 10_000);
  if (manwon === 0) return `${sign}${numberFormat.format(Math.abs(value))}원`;
  const eok = Math.floor(manwon / 10_000);
  const rest = manwon % 10_000;
  if (eok === 0) return `${sign}${numberFormat.format(rest)}만`;
  return rest === 0
    ? `${sign}${eok}억`
    : `${sign}${eok}억 ${numberFormat.format(rest)}만`;
}

export function formatPercent(ratio: number) {
  return `${(ratio * 100).toFixed(1)}%`;
}

export function formatRate(rate: number | undefined) {
  if (rate == null) return "";
  return `${Number((rate * 100).toFixed(2))}%`;
}

/** 기간에 일부만 들어간 달의 보조 문구. 예: "15일까지", "10일부터". */
export function partialMonthNote(month: string, from: string, to: string) {
  const parts: string[] = [];
  if (from.startsWith(`${month}-`) && !from.endsWith("-01"))
    parts.push(`${Number(from.slice(8))}일부터`);
  if (to.startsWith(`${month}-`)) parts.push(`${Number(to.slice(8))}일까지`);
  return parts.join(" ");
}

const GENUS_PALETTE = [
  "#16853b",
  "#286aa6",
  "#7c4ba2",
  "#c66f00",
  "#b5487a",
  "#2f8c8c",
  "#8a6d1f",
];
const UNSPECIFIED_COLOR = "#8b968e";

/** 응답에 처음 나온 순서대로 속 색을 정한다. 속 미기재는 회색이다. */
export function genusColors(
  rows: readonly SalesPerformanceViewRow[],
): Map<string | null, string> {
  const colors = new Map<string | null, string>();
  for (const row of rows) {
    const genus = row.genus ?? null;
    if (colors.has(genus)) continue;
    const index = [...colors.keys()].filter((key) => key !== null).length;
    colors.set(
      genus,
      genus === null
        ? UNSPECIFIED_COLOR
        : GENUS_PALETTE[index % GENUS_PALETTE.length],
    );
  }
  return colors;
}

/** 차트 축 값과 단위. 매출은 만 원 단위 정수, 평균 단가는 원, 수량은 그대로다. */
export function chartAxis(metric: ChartMetric): {
  unit: string;
  format: (value: number) => string;
} {
  if (metric === "AMOUNT")
    return {
      unit: "단위: 만 원",
      format: (value) => numberFormat.format(Math.round(value / 10_000)),
    };
  return {
    unit: metric === "AVERAGE_UNIT_PRICE" ? "단위: 원" : "",
    format: (value) => numberFormat.format(value),
  };
}
