"use client";

import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { cn } from "@/shared/lib/cn";
import {
  SALES_PERFORMANCE_GROUP_BYS,
  type SalesPerformanceGroupBy,
} from "../lib/salesPerformanceRouteState";
import {
  CHART_METRIC_LABELS,
  GROUP_BY_LABELS,
  type ChartMetric,
} from "../lib/salesPerformanceView";
import type { SalesPerformance } from "../model/types";
import { SalesPerformanceChart } from "./SalesPerformanceChart";
import { SalesPerformanceTable } from "./SalesPerformanceTable";

const GROUP_NOTES: Record<SalesPerformanceGroupBy, string> = {
  MONTH: "",
  VARIETY: "품종 이름은 현재 품종 관리 이름입니다.",
  GENUS: "",
  GENUS_SPEC:
    "속은 매출 순, 규격은 숫자 → 대·상·중·하 → 보·소 순 · 단위 없는 숫자는 카틀레야=송이, 그 외=대",
  PARTNER: "",
  SALES_TYPE: "",
};

export function SalesPerformanceReport({
  data,
  groupBy,
  chartMetric,
  loading,
  onChartMetricChange,
  onGroupByChange,
}: {
  data: SalesPerformance;
  groupBy: SalesPerformanceGroupBy;
  chartMetric: ChartMetric;
  loading: boolean;
  onChartMetricChange: (metric: ChartMetric) => void;
  onGroupByChange: (groupBy: SalesPerformanceGroupBy) => void;
}) {
  const dateNote =
    data.auctionDateBasis === "AUCTION"
      ? "날짜: 일반=판매일, 경매=낙찰일"
      : "날짜: 일반=판매일, 경매=출하일";
  const note = [GROUP_NOTES[groupBy], dateNote].filter(Boolean).join(" · ");
  // 응답이 바뀐 groupBy를 따라오기 전에는 이전 응답을 이전 기준으로 그린다.
  const shownGroupBy = data.groupBy ?? groupBy;

  return (
    <section
      aria-label="판매 실적"
      aria-busy={loading || undefined}
      className="flex flex-col overflow-hidden rounded-lg border border-border bg-white fit-screen:min-h-0 fit-screen:flex-1"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pr-3">
        <div
          role="tablist"
          aria-label="묶는 기준"
          className="flex overflow-x-auto"
        >
          {SALES_PERFORMANCE_GROUP_BYS.map((value) => {
            const selected = value === groupBy;
            return (
              <button
                key={value}
                role="tab"
                type="button"
                aria-selected={selected}
                className={cn(
                  "h-10 shrink-0 border-b-[3px] px-3.5 text-sm whitespace-nowrap",
                  selected
                    ? "border-primary font-bold text-foreground"
                    : "border-transparent font-semibold text-muted-foreground hover:text-foreground",
                )}
                onClick={() => {
                  if (!selected) onGroupByChange(value);
                }}
              >
                {GROUP_BY_LABELS[value]}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-2 py-1.5">
          <span className="text-xs text-muted-foreground">차트 값</span>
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
          "grid gap-0 transition-opacity lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] fit-screen:min-h-0 fit-screen:flex-1",
          loading && "opacity-60",
        )}
      >
        <SalesPerformanceChart
          data={data}
          groupBy={shownGroupBy}
          metric={chartMetric}
        />
        <div className="flex min-h-0 flex-col gap-1.5 px-3 pt-2 pb-3">
          <p className="text-xs text-muted-foreground">{note}</p>
          <SalesPerformanceTable data={data} groupBy={shownGroupBy} />
          {data.truncated ? (
            <p className="text-xs font-semibold text-warning">
              행이 많아 앞의 {data.rows?.length ?? 0}개만 표시합니다. 합계는
              전체 기준입니다.
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
