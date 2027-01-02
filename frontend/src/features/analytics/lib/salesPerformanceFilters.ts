import type { AppliedFilterBadge } from "@/shared/ui/ListFilterToolbar";
import type { SalesPerformanceFilterOptions } from "../model/types";
import type {
  SalesPerformanceFilters,
  SalesPerformanceRouteState,
} from "./salesPerformanceRouteState";
import { genusLabel, SALES_TYPE_LABELS } from "./salesPerformanceView";

type FilterKey = keyof SalesPerformanceFilters;

/** 적용된 필터의 이름과 표시 값. 조건 배지가 쓴다. */
function appliedFilters(
  state: SalesPerformanceRouteState,
  options: SalesPerformanceFilterOptions | undefined,
): { key: FilterKey; name: string; value: string }[] {
  const applied: { key: FilterKey; name: string; value: string }[] = [];
  if (state.salesType)
    applied.push({
      key: "salesType",
      name: "판매 유형",
      value: SALES_TYPE_LABELS[state.salesType],
    });
  if (state.partnerId) {
    const name = options?.partners.find(
      (partner) => String(partner.id) === state.partnerId,
    )?.name;
    applied.push({
      key: "partnerId",
      name: "거래처",
      value: name ?? `#${state.partnerId}`,
    });
  }
  if (state.genus)
    applied.push({ key: "genus", name: "속", value: genusLabel(state.genus) });
  if (state.varietyId) {
    const name = options?.varieties.find(
      (variety) => String(variety.id) === state.varietyId,
    )?.name;
    applied.push({
      key: "varietyId",
      name: "품종",
      value: name ?? `#${state.varietyId}`,
    });
  }
  return applied;
}

export function filterBadges(
  state: SalesPerformanceRouteState,
  options: SalesPerformanceFilterOptions | undefined,
  onRemove: (keys: readonly FilterKey[]) => void,
): AppliedFilterBadge[] {
  return appliedFilters(state, options).map((filter) => ({
    key: filter.key,
    label: `${filter.name}: ${filter.value}`,
    onRemove: () => onRemove([filter.key]),
  }));
}
