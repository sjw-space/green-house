"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { getApiErrorMessage } from "@/shared/api/client";
import { useUrlSearchParamsWriter } from "@/shared/lib/useUrlSearchParamsWriter";
import { useRuntimeContext } from "@/shared/runtime/RuntimeContext";
import { TabError } from "@/shared/ui/TabLayout";
import {
  readSalesPerformanceRouteState,
  toSalesPerformanceSearchParams,
  type SalesPerformanceRouteState,
} from "../lib/salesPerformanceRouteState";
import type { ChartMetric } from "../lib/salesPerformanceView";
import {
  salesPerformanceFilterOptionsQueryOptions,
  salesPerformanceQueryOptions,
} from "../model/salesPerformanceQueryOptions";
import { SalesPerformanceConditions } from "./SalesPerformanceConditions";
import { SalesPerformanceReport } from "./SalesPerformanceReport";
import { SalesPerformanceSummary } from "./SalesPerformanceSummary";

export function SalesPerformancePage() {
  const writeSearchParams = useUrlSearchParamsWriter();
  const state = readSalesPerformanceRouteState(useSearchParams());
  const { businessDate } = useRuntimeContext();
  const report = useQuery(salesPerformanceQueryOptions(state));
  const filterOptions = useQuery(salesPerformanceFilterOptionsQueryOptions());
  const [chartMetric, setChartMetric] = useState<ChartMetric>("AMOUNT");

  function navigate(next: SalesPerformanceRouteState) {
    writeSearchParams((params) => {
      for (const key of [...params.keys()]) params.delete(key);
      toSalesPerformanceSearchParams(next).forEach((value, key) =>
        params.set(key, value),
      );
    }, "push");
  }

  const data = report.data;
  const range = data?.range;
  const error = report.error
    ? getApiErrorMessage(report.error, "판매 실적을 불러오지 못했습니다.")
    : null;

  return (
    <main className="flex flex-col gap-2 fit-screen:min-h-0">
      <SalesPerformanceConditions
        key={JSON.stringify(state)}
        state={state}
        businessDate={businessDate}
        appliedFrom={range?.from ?? state.from}
        appliedTo={range?.to ?? state.to}
        commissionRate={data?.auctionCommissionRate}
        filterOptions={filterOptions.data}
        loading={report.isFetching}
        onChange={navigate}
      />
      <TabError message={error} />
      {data ? (
        <>
          <SalesPerformanceSummary
            total={data.total ?? {}}
            netOfCommission={data.auctionAmount === "NET_OF_COMMISSION"}
          />
          <SalesPerformanceReport
            data={data}
            groupBy={state.groupBy}
            chartMetric={chartMetric}
            loading={report.isFetching}
            onChartMetricChange={setChartMetric}
            onGroupByChange={(groupBy) => navigate({ ...state, groupBy })}
          />
        </>
      ) : null}
    </main>
  );
}
