"use client";

import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from "recharts";
import {
  CHART_METRIC_LABELS,
  chartPoints,
  formatNumber,
  formatWon,
  PARTIAL_MONTH_COLOR,
  spansMultipleYears,
  type ChartMetric,
} from "../../lib/salesPerformanceView";
import type { SalesPerformance } from "../../model/types";

/** The months as bars. The figures are in the table below, so the chart has no scale of its own. */
export function MobileSalesChart({
  data,
  metric,
}: {
  data: SalesPerformance;
  metric: ChartMetric;
}) {
  const rows = data.rows ?? [];
  const withYear = spansMultipleYears(
    data.range?.from ?? "",
    data.range?.to ?? "",
  );
  const points = chartPoints(rows, "MONTH", metric, withYear);
  if (points.every((point) => point.value === 0))
    return (
      <p className="px-3 py-8 text-center text-[0.9375rem] text-muted-foreground">
        표시할 값이 없습니다.
      </p>
    );

  return (
    <figure className="px-3">
      <div className="h-43">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={points}
            barCategoryGap="10%"
            margin={{ top: 8, right: 0, bottom: 0, left: 0 }}
          >
            <XAxis
              dataKey="label"
              tick={{ fontSize: "0.8125rem", fill: "var(--muted-foreground)" }}
              tickLine={false}
              axisLine={{ stroke: "var(--border)" }}
              height={26}
              // 월 이름을 숫자로 줄여 빠짐없이 쓴다. 12개월이 넘으면 일정한 간격으로 쓴다.
              interval={Math.ceil(points.length / 12) - 1}
              tickFormatter={monthNumber}
            />
            <Tooltip
              cursor={{ fill: "var(--panel)" }}
              formatter={(value) => [
                metric === "QUANTITY"
                  ? formatNumber(Number(value))
                  : formatWon(Number(value)),
                CHART_METRIC_LABELS[metric],
              ]}
            />
            <Bar dataKey="value" radius={[2, 2, 0, 0]} maxBarSize={44}>
              {points.map((point) => (
                <Cell key={point.key} fill={point.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      {rows.some((row) => row.partialPeriod) ? (
        <figcaption className="flex items-center gap-1.5 pb-2 text-meta text-muted-foreground">
          <span
            aria-hidden="true"
            className="inline-block size-2.5"
            style={{ background: PARTIAL_MONTH_COLOR }}
          />
          기간에 일부만 포함된 달
        </figcaption>
      ) : null}
    </figure>
  );
}

/** `2026년 3월` → `3` */
function monthNumber(label: string) {
  return /(\d+)월$/.exec(label)?.[1] ?? label;
}
