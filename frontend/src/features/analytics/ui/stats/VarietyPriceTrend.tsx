"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { cn } from "@/shared/lib/cn";
import {
  formatNumber,
  formatWon,
  SALES_TYPE_COLORS,
  SALES_TYPE_LABELS,
  spansMultipleYears,
} from "../../lib/salesPerformanceView";
import type { SalesType } from "../../lib/salesPerformanceRouteState";
import { weekLabel, weekRangeLabel } from "../../lib/varietyStatsView";
import type { VarietyPriceWeek } from "../../model/types";
import { EmptyStats } from "./EmptyStats";

const SERIES = [
  {
    type: "DIRECT",
    price: "directAverageUnitPrice",
    quantity: "directQuantity",
  },
  {
    type: "AUCTION",
    price: "auctionAverageUnitPrice",
    quantity: "auctionQuantity",
  },
] as const satisfies readonly {
  type: SalesType;
  price: keyof VarietyPriceWeek;
  quantity: keyof VarietyPriceWeek;
}[];
const SYNC_ID = "variety-price-weeks";
// rem이라 글자 크기 설정을 따라간다.
const TICK = { fontSize: "0.8125rem", fill: "#5f6c63" };
const COMPACT_TICK = { fontSize: 11 };
// 두 차트의 가로축을 맞추려고 같은 너비를 쓴다.
const AXIS_WIDTH = 60;
const COMPACT_AXIS_WIDTH = 52;
const MARGIN = { top: 8, right: 12, bottom: 0, left: 0 };
// 맨 아래 단가 눈금의 글자가 잘리지 않을 여백.
const PRICE_MARGIN = { ...MARGIN, bottom: 8 };
const QUANTITY_COLOR = "#b9c4bb";

const TREND_NOTE = "단위: 원 · 판매 없는 주는 선을 끊습니다";

function shownSeries(weeks: VarietyPriceWeek[]) {
  return SERIES.filter((series) =>
    weeks.some((week) => week[series.price] != null),
  );
}

export function PriceTrendLegend({ weeks }: { weeks: VarietyPriceWeek[] }) {
  return (
    <>
      {shownSeries(weeks).map((series) => (
        <span key={series.type} className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="inline-block h-0.5 w-4"
            style={{ background: SALES_TYPE_COLORS[series.type] }}
          />
          {SALES_TYPE_LABELS[series.type]}
        </span>
      ))}
      <span className="flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className="inline-block size-2.5 rounded-[2px]"
          style={{ background: QUANTITY_COLOR }}
        />
        수량
      </span>
    </>
  );
}

/** 주별 평균 단가 선과 그 아래 판매 수량 막대. 단위가 달라 축을 나누고 가로축만 맞춘다. */
export function VarietyPriceTrend({
  weeks,
  from,
  to,
  compact = false,
}: {
  weeks: VarietyPriceWeek[];
  from: string;
  to: string;
  /** 휴대폰: 높이를 정해 두고 범례를 차트 위에 쓴다. */
  compact?: boolean;
}) {
  if (weeks.length === 0) return <EmptyStats>판매가 없습니다.</EmptyStats>;
  const withYear = spansMultipleYears(from, to);
  const shown = shownSeries(weeks);
  const tick = compact ? COMPACT_TICK : TICK;
  const axisWidth = compact ? COMPACT_AXIS_WIDTH : AXIS_WIDTH;
  const dense = weeks.length > 26;
  const busiest = Math.max(1, ...weeks.map((week) => week.quantity ?? 0));

  return (
    <figure
      className={cn("flex flex-col", compact ? "gap-1" : "min-h-0 flex-1")}
    >
      {compact ? (
        <figcaption className="flex flex-wrap items-center gap-x-3 text-xs text-foreground-subtle">
          <PriceTrendLegend weeks={weeks} />
          <span className="ml-auto text-muted-foreground">{TREND_NOTE}</span>
        </figcaption>
      ) : null}
      <div className={compact ? "h-44" : "min-h-0 flex-1"}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={weeks} syncId={SYNC_ID} margin={PRICE_MARGIN}>
            <CartesianGrid stroke="#edf0ec" vertical={false} />
            <XAxis
              dataKey="weekStart"
              hide
              // 점을 아래 수량 막대의 가운데에 맞춘다.
              scale={compact ? "auto" : "band"}
            />
            <YAxis
              domain={["auto", "auto"]}
              interval={0}
              tick={tick}
              tickFormatter={(value: number) => formatNumber(value)}
              tickLine={false}
              axisLine={false}
              width={axisWidth}
            />
            <Tooltip
              content={({ active, payload }) => (
                <WeekTooltip
                  week={
                    active
                      ? (payload?.[0]?.payload as VarietyPriceWeek | undefined)
                      : undefined
                  }
                />
              )}
            />
            {shown.map((series) => (
              <Line
                key={series.type}
                type="linear"
                dataKey={series.price}
                stroke={SALES_TYPE_COLORS[series.type]}
                strokeWidth={2}
                dot={{
                  r: dense ? 2 : 3.5,
                  fill: SALES_TYPE_COLORS[series.type],
                  stroke: "#fff",
                  strokeWidth: dense ? 0 : 1.5,
                }}
                connectNulls={false}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="h-20 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={weeks} syncId={SYNC_ID} margin={MARGIN}>
            <XAxis
              dataKey="weekStart"
              tick={tick}
              tickLine={false}
              interval={compact ? "preserveEnd" : "equidistantPreserveStart"}
              minTickGap={8}
              tickFormatter={(value: string) => weekLabel(value, withYear)}
            />
            <YAxis
              tick={tick}
              tickFormatter={(value: number) => formatNumber(value)}
              domain={[0, busiest]}
              ticks={[0, busiest]}
              tickLine={false}
              axisLine={false}
              width={axisWidth}
            />
            <Tooltip cursor={{ fill: "#f6f8f5" }} content={() => null} />
            <Bar
              dataKey="quantity"
              fill={QUANTITY_COLOR}
              radius={[2, 2, 0, 0]}
              maxBarSize={22}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      {compact ? null : (
        <figcaption className="shrink-0 pt-0.5 text-meta text-muted-foreground">
          {TREND_NOTE}
        </figcaption>
      )}
    </figure>
  );
}

function WeekTooltip({ week }: { week: VarietyPriceWeek | undefined }) {
  if (!week?.weekStart) return null;
  return (
    <div className="rounded-md border border-border bg-white px-2.5 py-2 text-xs shadow-sm">
      <p className="font-semibold">{weekRangeLabel(week.weekStart)}</p>
      {week.quantity ? (
        SERIES.filter((series) => week[series.price] != null).map((series) => (
          <p
            key={series.type}
            className="mt-1 flex items-center gap-1.5 tabular-nums"
          >
            <span
              aria-hidden="true"
              className="inline-block h-0.5 w-3"
              style={{ background: SALES_TYPE_COLORS[series.type] }}
            />
            {SALES_TYPE_LABELS[series.type]} {formatWon(week[series.price])} ·{" "}
            {formatNumber(week[series.quantity])}개
          </p>
        ))
      ) : (
        <p className="mt-1 text-muted-foreground">판매 없음</p>
      )}
    </div>
  );
}
