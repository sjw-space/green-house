"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { SalesPerformanceGroupBy } from "../../lib/salesPerformanceRouteState";
import {
  CHART_METRIC_LABELS,
  chartAxis,
  chartPoints,
  formatNumber,
  formatWon,
  PARTIAL_MONTH_COLOR,
  spansMultipleYears,
  type ChartMetric,
} from "../../lib/salesPerformanceView";
import type { SalesPerformance } from "../../model/types";

export function MobileSalesChart({
  data,
  groupBy,
  metric,
}: {
  data: SalesPerformance;
  groupBy: SalesPerformanceGroupBy;
  metric: ChartMetric;
}) {
  const rows = data.rows ?? [];
  const range = data.range;
  const withYear = spansMultipleYears(range?.from ?? "", range?.to ?? "");
  const monthly = groupBy === "MONTH";
  const points = chartPoints(rows, groupBy, metric, withYear);
  const axis = chartAxis(metric);
  const formatValue = axis.format;
  const formatTooltip = (value: number) =>
    metric === "QUANTITY" ? formatNumber(value) : formatWon(value);
  const title = monthly
    ? `월별 ${CHART_METRIC_LABELS[metric]}`
    : `${CHART_METRIC_LABELS[metric]} 상위 ${points.length}개`;
  const hasValue = points.some((point) => point.value !== 0);

  return (
    <figure className="flex min-h-64 flex-col gap-1 border-b border-border-subtle px-3 pt-2 pb-2">
      <figcaption className="flex flex-wrap items-center justify-between gap-x-2">
        <h2 className="text-sm font-bold whitespace-nowrap">{title}</h2>
        <span className="ml-auto flex items-center gap-3 text-xs whitespace-nowrap text-muted-foreground">
          {monthly && rows.some((row) => row.partialPeriod) ? (
            <span className="flex items-center gap-1">
              <span
                aria-hidden="true"
                className="inline-block h-2.5 w-2.5 rounded-sm"
                style={{ background: PARTIAL_MONTH_COLOR }}
              />
              기간에 일부만 포함된 달
            </span>
          ) : null}
          {axis.unit ? <span>{axis.unit}</span> : null}
        </span>
      </figcaption>
      {hasValue ? (
        <div className="min-h-56 flex-1">
          <ResponsiveContainer width="100%" height="100%">
            {monthly ? (
              <BarChart
                data={points}
                margin={{ top: 8, right: 4, bottom: 0, left: 0 }}
              >
                <CartesianGrid
                  stroke="#edf0ec"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  // 월 이름을 숫자로 줄여 빠짐없이 쓴다. 12개월이 넘으면 일정한 간격으로 쓴다.
                  interval={Math.ceil(points.length / 12) - 1}
                  tickFormatter={monthNumber}
                />
                <YAxis
                  tick={{ fontSize: 11 }}
                  tickFormatter={formatValue}
                  tickLine={false}
                  axisLine={false}
                  width={64}
                />
                <Tooltip
                  cursor={{ fill: "#f6f8f5" }}
                  formatter={(value) => [
                    formatTooltip(Number(value)),
                    CHART_METRIC_LABELS[metric],
                  ]}
                />
                <Bar dataKey="value" radius={[3, 3, 0, 0]} maxBarSize={36}>
                  {points.map((point) => (
                    <Cell key={point.key} fill={point.color} />
                  ))}
                </Bar>
              </BarChart>
            ) : (
              <BarChart
                data={points}
                layout="vertical"
                margin={{ top: 4, right: 12, bottom: 0, left: 0 }}
              >
                <CartesianGrid
                  stroke="#edf0ec"
                  strokeDasharray="3 3"
                  horizontal={false}
                />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11 }}
                  tickFormatter={formatValue}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  tick={CategoryTick}
                  tickLine={false}
                  width={124}
                />
                <Tooltip
                  cursor={{ fill: "#f6f8f5" }}
                  formatter={(value) => [
                    formatTooltip(Number(value)),
                    CHART_METRIC_LABELS[metric],
                  ]}
                />
                <Bar dataKey="value" radius={[0, 3, 3, 0]} maxBarSize={18}>
                  {points.map((point) => (
                    <Cell key={point.key} fill={point.color} />
                  ))}
                </Bar>
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="flex flex-1 items-center justify-center py-10 text-sm text-muted-foreground">
          표시할 값이 없습니다.
        </p>
      )}
    </figure>
  );
}

/** 기본 tick은 축 너비에서 줄을 바꾸므로 한 줄로 그리고 넘치면 말줄임한다. */
function CategoryTick({
  x,
  y,
  payload,
}: {
  x?: number | string;
  y?: number | string;
  payload?: { value?: string };
}) {
  const text = String(payload?.value ?? "");
  const shown = text.length > 12 ? `${text.slice(0, 11)}…` : text;
  return (
    <text
      x={Number(x ?? 0) - 4}
      y={Number(y ?? 0)}
      dy={4}
      fill="#344138"
      fontSize={11}
      textAnchor="end"
    >
      <title>{text}</title>
      {shown}
    </text>
  );
}

/** `2026년 3월` → `3` */
function monthNumber(label: string) {
  return /(\d+)월$/.exec(label)?.[1] ?? label;
}
