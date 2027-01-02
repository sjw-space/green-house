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
import type { SalesPerformanceGroupBy } from "../lib/salesPerformanceRouteState";
import {
  CHART_METRIC_LABELS,
  chartAxis,
  chartGenera,
  chartPoints,
  formatNumber,
  formatWon,
  PARTIAL_MONTH_COLOR,
  spansMultipleYears,
  type ChartMetric,
  type ChartPoint,
} from "../lib/salesPerformanceView";
import type { SalesPerformance } from "../model/types";
import { ColorDot } from "./ColorDot";

// rem이라 글자 크기 설정을 따라간다.
const TICK = { fontSize: "0.8125rem", fill: "var(--muted-foreground)" };

/** 넓은 화면의 차트. 월은 세로 막대, 그 밖은 값이 큰 순서의 가로 막대다. */
export function SalesPerformanceChart({
  data,
  groupBy,
  metric,
}: {
  data: SalesPerformance;
  groupBy: SalesPerformanceGroupBy;
  metric: ChartMetric;
}) {
  const rows = data.rows ?? [];
  const monthly = groupBy === "MONTH";
  const points = chartPoints(
    rows,
    groupBy,
    metric,
    spansMultipleYears(data.range?.from ?? "", data.range?.to ?? ""),
  );
  const axis = chartAxis(metric);
  const title = monthly
    ? `월별 ${CHART_METRIC_LABELS[metric]}`
    : `${CHART_METRIC_LABELS[metric]} 상위 ${points.length}개`;

  return (
    <figure className="flex min-h-0 flex-col border-r border-border px-5 pb-3">
      <figcaption className="flex min-h-11.25 shrink-0 flex-wrap items-center gap-x-4 py-1">
        <h2 className="text-sm font-semibold whitespace-nowrap">{title}</h2>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-x-3 text-meta text-muted-foreground">
          {groupBy === "VARIETY_SPEC"
            ? chartGenera(rows, metric).map((genus) => (
                <span key={genus.label} className="whitespace-nowrap">
                  <ColorDot color={genus.color} />
                  {genus.label}
                </span>
              ))
            : null}
          {monthly && rows.some((row) => row.partialPeriod) ? (
            <span className="whitespace-nowrap">
              <ColorDot color={PARTIAL_MONTH_COLOR} />
              기간에 일부만 포함된 달
            </span>
          ) : null}
          {axis.unit ? (
            <span className="whitespace-nowrap">
              {monthly ? axis.unit : axis.unit.replace("단위: ", "")}
            </span>
          ) : null}
        </div>
      </figcaption>
      {points.some((point) => point.value !== 0) ? (
        monthly ? (
          <MonthBars points={points} metric={metric} />
        ) : (
          <RankedBars points={points} metric={metric} />
        )
      ) : (
        <p className="flex flex-1 items-center justify-center py-10 text-sm text-muted-foreground">
          표시할 값이 없습니다.
        </p>
      )}
    </figure>
  );
}

function exactValue(value: number, metric: ChartMetric) {
  return metric === "QUANTITY" ? formatNumber(value) : formatWon(value);
}

function MonthBars({
  points,
  metric,
}: {
  points: ChartPoint[];
  metric: ChartMetric;
}) {
  return (
    <div className="min-h-0 flex-1">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={points}
          margin={{ top: 8, right: 0, bottom: 0, left: 0 }}
        >
          <CartesianGrid stroke="var(--border-subtle)" vertical={false} />
          <XAxis
            dataKey="label"
            tick={TICK}
            tickLine={false}
            axisLine={{ stroke: "var(--input)" }}
            interval="equidistantPreserveStart"
          />
          <YAxis
            tick={TICK}
            tickFormatter={chartAxis(metric).format}
            tickLine={false}
            axisLine={false}
            width="auto"
          />
          <Tooltip
            cursor={{ fill: "var(--panel)" }}
            formatter={(value) => [
              exactValue(Number(value), metric),
              CHART_METRIC_LABELS[metric],
            ]}
          />
          <Bar
            dataKey="value"
            radius={[4, 4, 0, 0]}
            maxBarSize={28}
            isAnimationActive={false}
          >
            {points.map((point) => (
              <Cell key={point.key} fill={point.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** 이름과 값을 막대에 붙여 쓰므로 축과 눈금이 없다. 마우스를 올리면 줄이지 않은 값을 쓴다. */
function RankedBars({
  points,
  metric,
}: {
  points: ChartPoint[];
  metric: ChartMetric;
}) {
  const longest = Math.max(...points.map((point) => point.value));
  const { format } = chartAxis(metric);

  return (
    <div className="table-scroll min-h-0 flex-1 overflow-y-auto">
      <ol className="grid max-h-full min-h-min auto-rows-[minmax(1.75rem,2.5rem)] grid-cols-[fit-content(40%)_minmax(0,1fr)] text-meta tabular-nums">
        {points.map((point) => (
          <li
            key={point.key}
            className="group col-span-2 grid grid-cols-subgrid items-center hover:bg-panel"
          >
            <span className="pr-2.5 text-right leading-tight break-keep">
              {point.label}
            </span>
            <span className="flex h-full items-center border-l border-input">
              <span
                aria-hidden="true"
                className="h-4.5 shrink-0 rounded-r-sm"
                style={{
                  width: `calc((100% - 6.5rem) * ${point.value / longest})`,
                  background: point.color,
                }}
              />
              <span aria-hidden="true" className="ml-2 whitespace-nowrap">
                <span className="text-muted-foreground group-hover:hidden">
                  {format(point.value)}
                </span>
                <span className="hidden group-hover:inline">
                  {exactValue(point.value, metric)}
                </span>
              </span>
              <span className="sr-only">{exactValue(point.value, metric)}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
