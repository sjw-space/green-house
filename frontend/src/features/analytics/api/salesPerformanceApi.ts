import { fetchApi } from "@/shared/api/client";
import { slipVarietyTexts, varietyLabel } from "@/entities/farm/slipVariety";
import type { components } from "@/shared/api/generated/openapi";
import {
  toSalesPerformanceSearchParams,
  type SalesPerformanceRouteState,
} from "../lib/salesPerformanceRouteState";
import {
  toVarietyStatsApiParams,
  type VarietyStatsRouteState,
} from "../lib/varietyStatsRouteState";
import type {
  SalesPerformance,
  SalesPerformanceFilterOptions,
  VarietyStats,
} from "../model/types";

function slipVarietyOptionName(name: string, genus: string) {
  const note = name === genus ? slipVarietyTexts(name, genus)?.note : null;
  return note ? `${name} (${note})` : varietyLabel(name, genus);
}

type Schemas = components["schemas"];

/** 필터 선택지에 쓰는 거래처 상한. 운영 거래처 수가 넘으면 이름순 앞부분만 보인다. */
const PARTNER_OPTION_LIMIT = 100;

export function getSalesPerformance(
  state: SalesPerformanceRouteState,
  signal?: AbortSignal,
) {
  const query = toSalesPerformanceSearchParams(state).toString();
  return fetchApi<SalesPerformance>(
    `/analytics/sales-performance${query ? `?${query}` : ""}`,
    { signal },
  );
}

export function getVarietyStats(
  stats: VarietyStatsRouteState,
  list: SalesPerformanceRouteState,
  signal?: AbortSignal,
) {
  const query = toVarietyStatsApiParams(stats, list).toString();
  return fetchApi<VarietyStats>(
    `/analytics/varieties/${stats.varietyId}/sales-stats${query ? `?${query}` : ""}`,
    { signal },
  );
}

export async function getSalesPerformanceFilterOptions(
  signal?: AbortSignal,
): Promise<SalesPerformanceFilterOptions> {
  const partnerParams = new URLSearchParams({
    page: "0",
    size: String(PARTNER_OPTION_LIMIT),
  });
  const [genera, partners] = await Promise.all([
    fetchApi<Schemas["VarietyGeneraResponse"]>("/varieties/genera", {
      signal,
    }),
    fetchApi<Schemas["PageResponseBusinessPartnerOptionResponse"]>(
      `/business-partners/options?${partnerParams}`,
      { signal },
    ),
  ]);
  return {
    genera: genera?.genera ?? [],
    varieties: [
      ...(genera?.varieties ?? []).flatMap((variety) =>
        variety.id != null && variety.name
          ? [{ id: variety.id, name: variety.name, genus: variety.genus ?? "" }]
          : [],
      ),
      // These names repeat in every genus, so the genus is added.
      ...(genera?.slipVarieties ?? []).flatMap(({ id, name, genus }) =>
        id != null && name && genus
          ? [{ id, name: slipVarietyOptionName(name, genus), genus }]
          : [],
      ),
    ],
    partners: (partners?.content ?? []).flatMap((partner) =>
      partner.id != null && partner.name
        ? [{ id: partner.id, name: partner.name }]
        : [],
    ),
  };
}
