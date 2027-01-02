"use client";

import { Fragment } from "react";
import { cn } from "@/shared/lib/cn";
import { folderTabClass } from "@/shared/ui/FilterTabs";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import {
  SALES_PERFORMANCE_GROUP_BYS,
  type SalesPerformanceGroupBy,
} from "../lib/salesPerformanceRouteState";
import {
  CHART_METRIC_LABELS,
  GROUP_BY_LABELS,
  reportNote,
  type ChartMetric,
} from "../lib/salesPerformanceView";
import type { OpenVarietyStats } from "../lib/varietyStatsRouteState";
import type { SalesPerformance } from "../model/types";
import { SalesPerformanceChart } from "./SalesPerformanceChart";
import { SalesPerformanceTable } from "./SalesPerformanceTable";

export function SalesPerformanceReport({
  data,
  groupBy,
  chartMetric,
  loading,
  returnedStatsKey,
  onChartMetricChange,
  onGroupByChange,
  onOpenStats,
}: {
  data: SalesPerformance;
  groupBy: SalesPerformanceGroupBy;
  chartMetric: ChartMetric;
  loading: boolean;
  returnedStatsKey: string | null;
  onChartMetricChange: (metric: ChartMetric) => void;
  onGroupByChange: (groupBy: SalesPerformanceGroupBy) => void;
  onOpenStats: OpenVarietyStats;
}) {
  // 응답이 바뀐 groupBy를 따라오기 전에는 이전 응답을 이전 기준으로 그린다.
  const shownGroupBy = data.groupBy ?? groupBy;

  return (
    <section
      aria-label="판매 실적"
      aria-busy={loading || undefined}
      className="flex min-h-96 flex-1 flex-col border-t border-border-strong"
    >
      <div className="flex shrink-0 flex-wrap items-end justify-between gap-x-4 border-b border-input px-5 pt-1.5">
        <div
          role="tablist"
          aria-label="묶는 기준"
          data-folder-tabs
          className="flex flex-wrap gap-1"
        >
          {SALES_PERFORMANCE_GROUP_BYS.map((value) => {
            const selected = value === groupBy;
            return (
              <button
                key={value}
                role="tab"
                type="button"
                aria-selected={selected}
                className={folderTabClass(selected)}
                onClick={() => {
                  if (!selected) onGroupByChange(value);
                }}
              >
                {GROUP_BY_LABELS[value]}
              </button>
            );
          })}
        </div>
        <div className="ml-auto flex items-center gap-2 pb-1.5">
          <span className="text-meta text-muted-foreground">차트 값</span>
          <SegmentedControl<ChartMetric>
            label="차트 값"
            value={chartMetric}
            options={(
              ["AMOUNT", "QUANTITY", "AVERAGE_UNIT_PRICE"] as const
            ).map((value) => ({ value, label: CHART_METRIC_LABELS[value] }))}
            onChange={onChartMetricChange}
          />
        </div>
      </div>
      <div
        className={cn(
          "grid min-h-0 flex-1 grid-cols-[minmax(0,42fr)_minmax(0,58fr)] grid-rows-[minmax(0,1fr)] transition-opacity xl:grid-cols-[minmax(0,46fr)_minmax(0,54fr)]",
          loading && "opacity-60",
        )}
      >
        <SalesPerformanceChart
          data={data}
          groupBy={shownGroupBy}
          metric={chartMetric}
        />
        <div className="flex min-h-0 flex-col pl-5">
          <p className="shrink-0 pt-2 pr-5 pb-1 text-meta text-muted-foreground">
            {reportNote(groupBy, data.auctionDateBasis)
              .split(" · ")
              .map((part, index) => (
                <Fragment key={part}>
                  {index > 0 ? " · " : null}
                  <span className="inline-block">{part}</span>
                </Fragment>
              ))}
          </p>
          <SalesPerformanceTable
            data={data}
            groupBy={shownGroupBy}
            returnedStatsKey={returnedStatsKey}
            onOpenStats={onOpenStats}
          />
          {data.truncated ? (
            <p className="shrink-0 py-2 pr-5 text-meta text-warning">
              행이 많아 앞의 {data.rows?.length ?? 0}개만 표시합니다. 합계는
              전체 기준입니다.
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
