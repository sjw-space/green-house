"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { getApiErrorMessage } from "@/shared/api/client";
import { useUrlSearchParamsWriter } from "@/shared/lib/useUrlSearchParamsWriter";
import { useRuntimeContext } from "@/shared/runtime/RuntimeContext";
import {
  activePeriodPreset,
  periodPresetRange,
  readSalesPerformanceRouteState,
  toSalesPerformanceSearchParams,
  type PeriodPreset,
  type SalesPerformanceRouteState,
} from "../lib/salesPerformanceRouteState";
import type { ChartMetric } from "../lib/salesPerformanceView";
import {
  salesPerformanceFilterOptionsQueryOptions,
  salesPerformanceQueryOptions,
} from "../model/salesPerformanceQueryOptions";

export type SalesPerformanceScreen = ReturnType<
  typeof useSalesPerformanceScreen
>;

/** 판매 실적 화면 상태. 조건은 URL, 차트 값만 지역 상태다. PC·휴대폰 화면이 함께 쓴다. */
export function useSalesPerformanceScreen() {
  const writeSearchParams = useUrlSearchParamsWriter();
  const state = readSalesPerformanceRouteState(useSearchParams());
  const { businessDate } = useRuntimeContext();
  const report = useQuery(salesPerformanceQueryOptions(state));
  const filterOptions = useQuery(salesPerformanceFilterOptionsQueryOptions());
  const [chartMetric, setChartMetric] = useState<ChartMetric>("AMOUNT");
  // Only breaks the tie between quick periods that cover the same dates; the period is the URL's.
  const [chosenPreset, setChosenPreset] = useState<PeriodPreset | null>(null);

  function navigate(next: SalesPerformanceRouteState) {
    writeSearchParams((params) => {
      for (const key of [...params.keys()]) params.delete(key);
      toSalesPerformanceSearchParams(next).forEach((value, key) =>
        params.set(key, value),
      );
    }, "push");
  }

  function selectPreset(preset: PeriodPreset) {
    setChosenPreset(preset);
    navigate({ ...state, ...periodPresetRange(preset, businessDate) });
  }

  const error = report.error
    ? getApiErrorMessage(report.error, "판매 실적을 불러오지 못했습니다.")
    : null;

  return {
    state,
    businessDate,
    data: report.data,
    loading: report.isFetching,
    error,
    filterOptions: filterOptions.data,
    chartMetric,
    setChartMetric,
    activePreset: activePeriodPreset(
      report.data?.range?.from ?? state.from,
      report.data?.range?.to ?? state.to,
      businessDate,
      chosenPreset,
    ),
    selectPreset,
    navigate,
  };
}
