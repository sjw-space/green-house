/**
 * 판매 실적 화면의 URL 상태. 기본값은 URL에서 생략하고, 서버 기본값(올해 1월 1일 ~ 업무일, 월별, 출하일, 낙찰금)과 맞춘다.
 * 필터는 각각 한 값만 받는다.
 */

export const SALES_PERFORMANCE_GROUP_BYS = [
  "MONTH",
  "VARIETY",
  "VARIETY_SPEC",
  "GENUS",
  "PARTNER",
  "SALES_TYPE",
] as const;
export type SalesPerformanceGroupBy =
  (typeof SALES_PERFORMANCE_GROUP_BYS)[number];

export const AUCTION_DATE_BASES = ["SHIPMENT", "AUCTION"] as const;
export type AuctionDateBasis = (typeof AUCTION_DATE_BASES)[number];

export const AUCTION_AMOUNT_BASES = ["GROSS", "NET_OF_COMMISSION"] as const;
export type AuctionAmountBasis = (typeof AUCTION_AMOUNT_BASES)[number];

export const SALES_TYPES = ["DIRECT", "AUCTION"] as const;
export type SalesType = (typeof SALES_TYPES)[number];

export type SalesPerformanceFilters = {
  salesType: SalesType | "";
  partnerId: string;
  varietyId: string;
  genus: string;
};

export type SalesPerformanceRouteState = SalesPerformanceFilters & {
  /** 비어 있으면 서버 기본 기간을 쓴다. */
  from: string;
  to: string;
  groupBy: SalesPerformanceGroupBy;
  auctionDateBasis: AuctionDateBasis;
  auctionAmount: AuctionAmountBasis;
};

export type SearchParamReader = {
  get(name: string): string | null;
};

export const DEFAULT_SALES_PERFORMANCE_STATE: SalesPerformanceRouteState = {
  from: "",
  to: "",
  groupBy: "MONTH",
  auctionDateBasis: "SHIPMENT",
  auctionAmount: "GROSS",
  salesType: "",
  partnerId: "",
  varietyId: "",
  genus: "",
};

export const EMPTY_SALES_PERFORMANCE_FILTERS: SalesPerformanceFilters = {
  salesType: "",
  partnerId: "",
  varietyId: "",
  genus: "",
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function createServerSearchParamReader(
  resolvedSearchParams: Record<string, string | string[] | undefined>,
): SearchParamReader {
  return {
    get(name) {
      const value = resolvedSearchParams[name];
      return Array.isArray(value) ? (value[0] ?? null) : (value ?? null);
    },
  };
}

export function readSalesPerformanceRouteState(
  params: SearchParamReader,
): SalesPerformanceRouteState {
  const defaults = DEFAULT_SALES_PERFORMANCE_STATE;
  return {
    from: readDate(params.get("from")),
    to: readDate(params.get("to")),
    groupBy: readEnum(
      params.get("groupBy"),
      SALES_PERFORMANCE_GROUP_BYS,
      defaults.groupBy,
    ),
    auctionDateBasis: readEnum(
      params.get("auctionDateBasis"),
      AUCTION_DATE_BASES,
      defaults.auctionDateBasis,
    ),
    auctionAmount: readEnum(
      params.get("auctionAmount"),
      AUCTION_AMOUNT_BASES,
      defaults.auctionAmount,
    ),
    salesType: readEnum(params.get("salesType"), SALES_TYPES, ""),
    partnerId: readId(params.get("partnerId")),
    varietyId: readId(params.get("varietyId")),
    genus: params.get("genus")?.trim() ?? "",
  };
}

/** URL과 API 요청에 같은 이름을 쓴다. 기본값과 빈 값은 생략한다. */
export function toSalesPerformanceSearchParams(
  state: SalesPerformanceRouteState,
): URLSearchParams {
  const params = new URLSearchParams();
  const defaults = DEFAULT_SALES_PERFORMANCE_STATE;
  for (const key of Object.keys(defaults) as (keyof typeof defaults)[]) {
    const value = state[key].trim();
    if (value && value !== defaults[key]) params.set(key, value);
  }
  return params;
}

export type PeriodPreset = "THIS_MONTH" | "THIS_YEAR" | "LAST_12_MONTHS";

export function periodPresetRange(
  preset: PeriodPreset,
  businessDate: string,
): { from: string; to: string } {
  const [year, month] = businessDate.split("-").map(Number);
  switch (preset) {
    case "THIS_MONTH":
      return { from: monthStart(year, month), to: businessDate };
    case "THIS_YEAR":
      return { from: `${year}-01-01`, to: businessDate };
    case "LAST_12_MONTHS": {
      const index = year * 12 + (month - 1) - 11;
      return {
        from: monthStart(Math.floor(index / 12), (index % 12) + 1),
        to: businessDate,
      };
    }
  }
}

/**
 * 적용된 기간과 같은 빠른 기간. 12월의 `올해`와 `최근 12개월`처럼 기간이 같은 항목이 여럿이면
 * 사용자가 누른 항목(`chosen`)을 우선한다.
 */
export function activePeriodPreset(
  from: string,
  to: string,
  businessDate: string,
  chosen: PeriodPreset | null = null,
): PeriodPreset | null {
  const presets = ["THIS_MONTH", "THIS_YEAR", "LAST_12_MONTHS"] as const;
  for (const preset of chosen ? [chosen, ...presets] : presets) {
    const range = periodPresetRange(preset, businessDate);
    if (range.from === from && range.to === to) return preset;
  }
  return null;
}

function monthStart(year: number, month: number) {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-01`;
}

export function readDate(value: string | null) {
  if (!value || !ISO_DATE.test(value)) return "";
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
    ? value
    : "";
}

export function readId(value: string | null) {
  return value && /^[1-9]\d{0,17}$/.test(value) ? value : "";
}

export function readEnum<const Value extends string, Fallback extends string>(
  value: string | null,
  allowed: readonly Value[],
  fallback: Fallback,
): Value | Fallback {
  return value != null && allowed.includes(value as Value)
    ? (value as Value)
    : fallback;
}
