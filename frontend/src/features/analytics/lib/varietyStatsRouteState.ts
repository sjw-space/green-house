import {
  readDate,
  readEnum,
  readId,
  SALES_TYPES,
  type SalesPerformanceRouteState,
  type SalesType,
  type SearchParamReader,
} from "./salesPerformanceRouteState";

/**
 * 판매 통계 화면의 URL 상태. 판매 실적 조건과 다른 이름(`stats…`)을 써서, 통계에서 조건을 바꿔도 목록의
 * 조건은 그대로 남는다. 경매 날짜·금액 기준은 목록 조건을 함께 쓴다.
 */
export type VarietyStatsRouteState = {
  varietyId: string;
  /** 빈 값이면 전체 규격, {@link UNSPECIFIED_SPEC}이면 규격 미기재. */
  spec: string;
  salesType: SalesType | "";
  partnerId: string;
  /** 비어 있으면 서버 기본 기간을 쓴다. */
  from: string;
  to: string;
};

export const UNSPECIFIED_SPEC = "-";

const PARAM_NAMES: Record<keyof VarietyStatsRouteState, string> = {
  varietyId: "statsVarietyId",
  spec: "statsSpec",
  salesType: "statsSalesType",
  partnerId: "statsPartnerId",
  from: "statsFrom",
  to: "statsTo",
};

/** 품종이 없거나 잘못되면 통계 화면이 아니다. */
export function readVarietyStatsRouteState(
  params: SearchParamReader,
): VarietyStatsRouteState | null {
  const varietyId = readId(params.get(PARAM_NAMES.varietyId));
  if (!varietyId) return null;
  return {
    varietyId,
    spec: params.get(PARAM_NAMES.spec)?.trim() ?? "",
    salesType: readEnum(params.get(PARAM_NAMES.salesType), SALES_TYPES, ""),
    partnerId: readId(params.get(PARAM_NAMES.partnerId)),
    from: readDate(params.get(PARAM_NAMES.from)),
    to: readDate(params.get(PARAM_NAMES.to)),
  };
}

export function setVarietyStatsSearchParams(
  params: URLSearchParams,
  stats: VarietyStatsRouteState,
) {
  for (const key of Object.keys(PARAM_NAMES) as (keyof typeof PARAM_NAMES)[]) {
    if (stats[key]) params.set(PARAM_NAMES[key], stats[key]);
    else params.delete(PARAM_NAMES[key]);
  }
}

/** 목록에서 누른 행의 통계. 숫자가 이어지도록 목록의 기간·판매 유형·거래처로 시작한다. */
export function varietyStatsFromList(
  list: SalesPerformanceRouteState,
  varietyId: number,
  spec: string,
): VarietyStatsRouteState {
  return {
    varietyId: String(varietyId),
    spec,
    salesType: list.salesType,
    partnerId: list.partnerId,
    from: list.from,
    to: list.to,
  };
}

/** API 요청 조건. 서버 기본값과 빈 값은 생략한다. */
export function toVarietyStatsApiParams(
  stats: VarietyStatsRouteState,
  list: Pick<SalesPerformanceRouteState, "auctionDateBasis" | "auctionAmount">,
): URLSearchParams {
  const params = new URLSearchParams();
  for (const key of ["spec", "salesType", "partnerId", "from", "to"] as const)
    if (stats[key]) params.set(key, stats[key]);
  if (list.auctionDateBasis !== "SHIPMENT")
    params.set("auctionDateBasis", list.auctionDateBasis);
  if (list.auctionAmount !== "GROSS")
    params.set("auctionAmount", list.auctionAmount);
  return params;
}

/** 목록에서 통계를 연 행을 가리키는 값. 규격 없이 열면 품종 행이다. */
export function varietyStatsKey(varietyId: number, spec: string) {
  return spec ? `${varietyId}:${spec}` : String(varietyId);
}

/** 규격을 빈 값으로 넘기면 품종 전체 통계다. */
export type OpenVarietyStats = (varietyId: number, spec: string) => void;
