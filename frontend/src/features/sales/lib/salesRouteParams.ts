import type { AuctionLotStage } from "@/entities/farm/types";
import type {
  AuctionFilterState,
  BusinessPartnerFilterState,
  SalesFilterState,
} from "../model/types";

export type RouteSearchParams =
  | Record<string, string | string[] | undefined>
  | undefined;

export type SalesRouteState<Filters> = {
  filters: Filters;
  page: number;
  size: number;
};

/** A list whose URL also names one row; links to a row leave the page out. */
export type SelectableRouteState<Filters> = SalesRouteState<Filters> & {
  pageInUrl: boolean;
};

export type SalesSlipsRouteState = SelectableRouteState<SalesFilterState> & {
  selectedSlipId: number | null;
};

export type AuctionRouteState = SelectableRouteState<AuctionFilterState> & {
  selectedLotId: number | null;
  arrivalPage: number;
};

export type ProceedsRouteState = {
  page: number;
  size: number;
  selectedProceedsId: number | null;
};

export type SearchParamReader = {
  get(name: string): string | null;
};

const AUCTION_LOT_STAGES: AuctionLotStage[] = [
  "AWAITING_AUCTION",
  "REAUCTION_WAITING",
  "RETURN_PENDING",
  "CLOSED",
];

export function createServerSearchParamReader(
  resolvedSearchParams: Record<string, string | string[] | undefined>,
): SearchParamReader {
  return {
    get(name) {
      const value = resolvedSearchParams?.[name];
      return Array.isArray(value) ? (value[0] ?? null) : (value ?? null);
    },
  };
}

export function readSalesRouteState(
  params: SearchParamReader,
): SalesSlipsRouteState {
  const rawStatus = params.get("salesStatus");
  const legacyType =
    rawStatus === "출고 완료"
      ? "DIRECT"
      : rawStatus === "출하 완료"
        ? "AUCTION"
        : "";
  const salesType =
    readEnumValue(params.get("salesType"), ["DIRECT", "AUCTION"]) ||
    (params.get("salesType") == null ? legacyType : "");
  return {
    filters: {
      from: params.get("from") ?? "",
      to: params.get("to") ?? "",
      partnerId: params.get("partnerId") ?? "",
      // TODO: 수납 비활성화 — 전표 등록 마무리 후 연결 예정. 기존 URL의 숨겨진 수납 필터도 무시한다.
      paymentStatus: "",
      salesStatus: legacyType
        ? "완료"
        : readEnumValue(rawStatus, ["작성중", "완료", "취소"]),
      salesType,
      keyword: params.get("keyword") ?? "",
    },
    page: readBoundedIntegerValue(
      params.get("page"),
      0,
      0,
      Number.MAX_SAFE_INTEGER,
    ),
    size: readBoundedIntegerValue(params.get("size"), 10, 1, 100),
    pageInUrl: params.get("page") != null,
    selectedSlipId: readOptionalPositiveInteger(params.get("slipId")),
  };
}

export function readBusinessPartnerRouteState(
  params: SearchParamReader,
): SalesRouteState<BusinessPartnerFilterState> {
  return {
    filters: {
      partnerType: readEnumValue(params.get("partnerType"), [
        "WHOLESALE",
        "RETAIL",
        "AUCTION_HOUSE",
      ]),
      active: readEnumValue(params.get("active"), ["ACTIVE", "INACTIVE"]),
      keyword: params.get("keyword") ?? "",
    },
    page: readBoundedIntegerValue(
      params.get("page"),
      0,
      0,
      Number.MAX_SAFE_INTEGER,
    ),
    size: readBoundedIntegerValue(params.get("size"), 10, 1, 100),
  };
}

export function readAuctionRouteState(
  params: SearchParamReader,
): AuctionRouteState {
  return {
    selectedLotId: readOptionalPositiveInteger(params.get("lotId")),
    arrivalPage: readBoundedIntegerValue(
      params.get("arrivalPage"),
      0,
      0,
      2_147_483_647,
    ),
    filters: {
      from: params.get("from") ?? "",
      to: params.get("to") ?? "",
      market: params.get("market") ?? "",
      variety: params.get("variety") ?? "",
      grade: params.get("grade") ?? "",
      // 이전 ?status= 주소는 단계 필터로 옮기지 않고 무시한다.
      stage: readEnumValue(params.get("stage"), AUCTION_LOT_STAGES),
      keyword: params.get("keyword") ?? "",
      reviewOnly: params.get("reviewOnly") === "true",
      returnOnly: params.get("returnOnly") === "true",
      waitingOnly: params.get("waitingOnly") === "true",
    },
    page: readBoundedIntegerValue(
      params.get("page"),
      0,
      0,
      Number.MAX_SAFE_INTEGER,
    ),
    size: readBoundedIntegerValue(params.get("size"), 20, 1, 100),
    pageInUrl: params.get("page") != null,
  };
}

export function readCreateSlip(params: SearchParamReader) {
  return params.get("createSlip") === "1";
}

export function readProceedsRouteState(
  params: SearchParamReader,
  scope: "default" | "auction" = "default",
): ProceedsRouteState {
  return {
    page: readBoundedIntegerValue(
      params.get(scope === "auction" ? "proceedsPage" : "page"),
      0,
      0,
      2_147_483_647,
    ),
    size: readBoundedIntegerValue(
      params.get(scope === "auction" ? "proceedsSize" : "size"),
      10,
      1,
      100,
    ),
    selectedProceedsId: readOptionalPositiveInteger(params.get("proceedsId")),
  };
}

export function readReceiptRouteState(params: SearchParamReader) {
  return {
    partnerId: readOptionalPositiveInteger(params.get("receiptPartnerId")),
    page: readBoundedIntegerValue(
      params.get("receiptPage"),
      0,
      0,
      2_147_483_647,
    ),
  };
}

export function readPaymentHistoryPage(
  params: SearchParamReader,
): number | null {
  const value = params.get("paymentPage");
  return value == null
    ? null
    : readBoundedIntegerValue(value, 0, 0, 2_147_483_647);
}

function readBoundedIntegerValue(
  value: string | null,
  defaultValue: number,
  minimum: number,
  maximum: number,
) {
  const parsed = value ? Number(value) : defaultValue;
  if (!Number.isInteger(parsed)) {
    return defaultValue;
  }
  return Math.min(Math.max(parsed, minimum), maximum);
}

function readEnumValue<const Value extends string>(
  value: string | null,
  allowedValues: readonly Value[],
): Value | "" {
  return value != null && allowedValues.includes(value as Value)
    ? (value as Value)
    : "";
}

function readOptionalPositiveInteger(value: string | null) {
  if (value == null || value === "") return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

export function readAllocationRouteState(params: SearchParamReader) {
  return {
    partnerId: readOptionalPositiveInteger(params.get("receiptPartnerId")),
    receiptId: readOptionalPositiveInteger(params.get("receiptId")),
    page: readBoundedIntegerValue(
      params.get("sourcePage"),
      0,
      0,
      2_147_483_647,
    ),
    allocationPage: readBoundedIntegerValue(
      params.get("allocationPage"),
      0,
      0,
      2_147_483_647,
    ),
  };
}

export function readSelectedBusinessPartnerId(params: SearchParamReader) {
  return readOptionalPositiveInteger(params.get("partnerId"));
}
