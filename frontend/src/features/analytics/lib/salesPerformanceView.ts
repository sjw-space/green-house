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
  VARIETY_SPEC: "품종+규격",
  GENUS: "속",
  PARTNER: "거래처",
  SALES_TYPE: "판매 유형",
};

export const SALES_TYPE_LABELS: Record<SalesType, string> = {
  DIRECT: "일반",
  AUCTION: "경매",
};

/** 차트 SVG fill에도 쓰므로 CSS 변수 대신 테마 색 값을 쓴다(success·info). */
export const SALES_TYPE_COLORS: Record<SalesType, string> = {
  DIRECT: "#16853b",
  AUCTION: "#286aa6",
};

export const CHART_METRIC_LABELS: Record<ChartMetric, string> = {
  AMOUNT: "매출",
  QUANTITY: "수량",
  AVERAGE_UNIT_PRICE: "평균 단가",
};

export const UNSPECIFIED_LABEL = "미기재";
export const UNLINKED_VARIETY_LABEL = "품종 미연결";

const GROUP_NOTES: Record<SalesPerformanceGroupBy, string> = {
  MONTH: "",
  VARIETY: "품종을 누르면 판매 통계",
  VARIETY_SPEC:
    "품종은 매출 순 · 같은 글자 등급도 품종마다 뜻이 다릅니다 · 이름을 누르면 판매 통계",
  GENUS: "",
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
      return row.varietyName || UNLINKED_VARIETY_LABEL;
    case "GENUS":
      return genusLabel(row.genus);
    case "VARIETY_SPEC":
      return `${row.varietyName || UNLINKED_VARIETY_LABEL} ${specLabel(row.spec)}`;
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
    case "VARIETY_SPEC":
      return !row.spec;
    case "GENUS":
      return !row.genus;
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

/** 지표 값이 큰 순서. 같은 값은 원래 순서를 지킨다. */
export function sortByMetric<Row extends SalesPerformanceViewRow>(
  rows: readonly Row[],
  metric: ChartMetric,
): Row[];
export function sortByMetric<Item>(
  items: readonly Item[],
  metric: ChartMetric,
  rowOf: (item: Item) => SalesPerformanceViewRow,
): Item[];
export function sortByMetric<Item>(
  items: readonly Item[],
  metric: ChartMetric,
  rowOf: (item: Item) => SalesPerformanceViewRow = (item) =>
    item as SalesPerformanceViewRow,
): Item[] {
  // Array.prototype.sort is stable.
  return [...items].sort(
    (left, right) =>
      metricValue(rowOf(right), metric) - metricValue(rowOf(left), metric),
  );
}

/** 순위 차트 대상. 월 기준이 아니면 지표 값이 큰 순서로 상위 {@code limit}개다. */
export function rankedRows<Row extends SalesPerformanceViewRow>(
  rows: readonly Row[],
  metric: ChartMetric,
  limit = 10,
): Row[] {
  return sortByMetric(
    rows.filter((row) => metricValue(row, metric) > 0),
    metric,
  ).slice(0, limit);
}

export type VarietySection<Row extends SalesPerformanceViewRow> = {
  varietyId: number | null;
  varietyName: string | null;
  genus: string | null;
  subtotal: Row | null;
  rows: Row[];
  /** 규격이 하나뿐이라 소계와 규격 행이 같다. 화면은 한 줄로 합친다. */
  single: boolean;
};

/** 품종+규격 행을 응답 순서대로 품종별로 묶고 서버 소계를 붙인다. */
export function groupRowsByVariety<Row extends SalesPerformanceViewRow>(
  rows: readonly Row[],
  subtotals: readonly Row[],
): VarietySection<Row>[] {
  const subtotalByVariety = new Map(
    subtotals.map((subtotal) => [subtotal.varietyId ?? null, subtotal]),
  );
  const sections = new Map<number | null, VarietySection<Row>>();
  for (const row of rows) {
    const varietyId = row.varietyId ?? null;
    const section = sections.get(varietyId);
    if (section) {
      section.rows.push(row);
      section.single = false;
      continue;
    }
    const subtotal = subtotalByVariety.get(varietyId) ?? null;
    sections.set(varietyId, {
      varietyId,
      varietyName: row.varietyName ?? null,
      genus: row.genus ?? null,
      subtotal,
      rows: [row],
      // 행이 잘려 규격 하나만 온 품종은 소계가 더 크므로 합치지 않는다.
      single:
        subtotal === null ||
        (subtotal.amount === row.amount && subtotal.quantity === row.quantity),
    });
  }
  return [...sections.values()];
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

const PRIMARY_COLOR = "#16853b";
/** 기간에 일부만 들어간 달의 막대. */
export const PARTIAL_MONTH_COLOR = "#9fd0ad";

export type ChartPoint = {
  key: string;
  label: string;
  value: number;
  color: string;
};

/** 차트에 그릴 막대. 월은 모두, 그 밖은 값이 큰 순서로 10개다. */
export function chartPoints(
  rows: readonly SalesPerformanceViewRow[],
  groupBy: SalesPerformanceGroupBy,
  metric: ChartMetric,
  spansYears: boolean,
): ChartPoint[] {
  const colors = genusColors(rows);
  const shown = groupBy === "MONTH" ? rows : rankedRows(rows, metric);
  return shown.map((row, index) => ({
    key: `${index}`,
    label: rowLabel(row, groupBy, spansYears),
    value: metricValue(row, metric),
    color: barColor(row, groupBy, colors),
  }));
}

/** 품종+규격 차트의 막대 색이 뜻하는 속. 그려진 막대의 속만 차트 순서대로 쓴다. */
export function chartGenera(
  rows: readonly SalesPerformanceViewRow[],
  metric: ChartMetric,
) {
  const colors = genusColors(rows);
  const genera = new Set(
    rankedRows(rows, metric).map((row) => row.genus ?? null),
  );
  return [...genera].map((genus) => ({
    label: genusLabel(genus),
    color: colors.get(genus) ?? PRIMARY_COLOR,
  }));
}

function barColor(
  row: SalesPerformanceViewRow,
  groupBy: SalesPerformanceGroupBy,
  genusColorMap: Map<string | null, string>,
) {
  if (groupBy === "MONTH")
    return row.partialPeriod ? PARTIAL_MONTH_COLOR : PRIMARY_COLOR;
  if (groupBy === "SALES_TYPE" && row.salesType)
    return SALES_TYPE_COLORS[row.salesType];
  if (groupBy === "GENUS" || groupBy === "VARIETY_SPEC")
    return genusColorMap.get(row.genus ?? null) ?? PRIMARY_COLOR;
  return PRIMARY_COLOR;
}
