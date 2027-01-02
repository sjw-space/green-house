"use client";

import { Fragment, useState, type ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/primitives/button";
import type { SalesPerformanceGroupBy } from "../../lib/salesPerformanceRouteState";
import {
  formatCompactWon,
  formatNumber,
  formatPercent,
  formatWon,
  GROUP_BY_LABELS,
  groupRowsByVariety,
  isUnspecifiedRow,
  partialMonthNote,
  rowLabel,
  shareOf,
  sortByMetric,
  spansMultipleYears,
  specLabel,
  UNLINKED_VARIETY_LABEL,
  type ChartMetric,
} from "../../lib/salesPerformanceView";
import {
  UNSPECIFIED_SPEC,
  varietyStatsKey,
  type OpenVarietyStats,
} from "../../lib/varietyStatsRouteState";
import type { SalesPerformance, SalesPerformanceRow } from "../../model/types";

type Stats = { returned: boolean; onOpen: () => void };

/**
 * The figures in a table as wide as a phone. Sales are rounded to 만 원; a pressed row spells them
 * out, with what the columns leave out and the way to the statistics.
 */
export function MobileSalesTable({
  data,
  groupBy,
  metric,
  returnedStatsKey,
  onOpenStats,
}: {
  data: SalesPerformance;
  groupBy: SalesPerformanceGroupBy;
  metric: ChartMetric;
  returnedStatsKey: string | null;
  onOpenStats: OpenVarietyStats;
}) {
  const rows = data.rows ?? [];
  const from = data.range?.from ?? "";
  const to = data.range?.to ?? "";
  const totalAmount = data.total?.amount ?? 0;
  const withYear = spansMultipleYears(from, to);
  const monthly = groupBy === "MONTH";
  const number = "px-0 text-right";

  const statsOf = (varietyId: number | null | undefined, spec = "") =>
    varietyId == null
      ? undefined
      : {
          returned: varietyStatsKey(varietyId, spec) === returnedStatsKey,
          onOpen: () => onOpenStats(varietyId, spec),
        };
  const shareOfRow = (row: SalesPerformanceRow | null) =>
    monthly ? undefined : shareOf(row?.amount, totalAmount);

  return (
    <div className="@container border-t border-border">
      <table className="w-full table-fixed border-separate border-spacing-0 text-base tabular-nums [&_:is(td,th)]:border-b [&_:is(td,th)]:border-border-subtle [&_:is(td,th):last-child]:pr-3">
        <thead>
          <tr className="h-8 text-meta text-muted-foreground *:font-normal">
            <th scope="col" className="pl-3 text-left">
              {groupBy === "VARIETY_SPEC" ? "품종" : GROUP_BY_LABELS[groupBy]}
            </th>
            <th scope="col" className={cn(number, "w-22")}>
              매출
            </th>
            <th scope="col" className={cn(number, "w-14")}>
              수량
            </th>
            {monthly ? (
              <th scope="col" className={cn(number, "w-12")}>
                전표
              </th>
            ) : null}
            <th
              scope="col"
              className={cn(number, monthly ? "w-20" : `w-15 ${averageCell}`)}
            >
              평균
            </th>
            {monthly ? null : (
              <th scope="col" className={cn(number, shareCell, "w-17")}>
                비중
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {groupBy === "VARIETY_SPEC"
            ? sortByMetric(
                groupRowsByVariety(rows, data.varietySubtotals ?? []),
                metric,
                (section) => section.subtotal ?? section.rows[0],
              ).map((section) => {
                const name = section.varietyName || UNLINKED_VARIETY_LABEL;
                const head = section.single
                  ? section.rows[0]
                  : section.subtotal;
                return (
                  <Fragment key={section.varietyId ?? "unlinked"}>
                    <Row
                      strong
                      muted={section.varietyId === null}
                      label={
                        section.single
                          ? `${name} ${specLabel(section.rows[0].spec)}`
                          : name
                      }
                      genus={section.genus}
                      row={head}
                      share={shareOfRow(head)}
                      monthly={false}
                      stats={statsOf(section.varietyId)}
                    />
                    {section.single
                      ? null
                      : section.rows.map((row, index) => (
                          <Row
                            key={index}
                            indent
                            muted={!row.spec}
                            label={specLabel(row.spec)}
                            row={row}
                            share={shareOfRow(row)}
                            monthly={false}
                            stats={statsOf(
                              section.varietyId,
                              row.spec || UNSPECIFIED_SPEC,
                            )}
                          />
                        ))}
                  </Fragment>
                );
              })
            : (monthly ? rows : sortByMetric(rows, metric)).map(
                (row, index) => (
                  <Row
                    key={index}
                    strong
                    muted={isUnspecifiedRow(row, groupBy)}
                    label={rowLabel(row, groupBy, withYear)}
                    note={
                      monthly && row.partialPeriod
                        ? partialMonthNote(row.month ?? "", from, to)
                        : null
                    }
                    genus={groupBy === "VARIETY" ? row.genus : null}
                    row={row}
                    share={shareOfRow(row)}
                    monthly={monthly}
                    stats={
                      groupBy === "VARIETY" ? statsOf(row.varietyId) : undefined
                    }
                  />
                ),
              )}
        </tbody>
      </table>
    </div>
  );
}

/** Larger letters leave no room for it: it is in the pressed row then. */
const shareCell = "@max-[22rem]:hidden";
/** The last one then, with the room to the edge. */
const averageCell = "@max-[22rem]:w-18 @max-[22rem]:pr-3";

function Row({
  label,
  note,
  genus,
  row,
  share,
  monthly,
  strong = false,
  indent = false,
  muted = false,
  stats,
}: {
  label: string;
  note?: string | null;
  genus?: string | null;
  row: SalesPerformanceRow | null;
  share?: number;
  monthly: boolean;
  strong?: boolean;
  indent?: boolean;
  muted?: boolean;
  /** Opens the sales statistics of the row. */
  stats?: Stats;
}) {
  const [open, setOpen] = useState(stats?.returned ?? false);
  const number = "px-0 text-right";
  const quiet = "text-[0.9375rem]";
  return (
    <>
      <tr
        className={cn("h-11", open && "bg-panel [&>*]:border-b-0!")}
        onClick={row ? () => setOpen(!open) : undefined}
      >
        <th
          scope="row"
          className={cn(
            "text-left",
            strong ? "font-semibold" : "font-normal",
            muted && "text-muted-foreground",
          )}
        >
          {row ? (
            // The row takes the press; the button is for the keyboard and screen readers.
            <button
              type="button"
              aria-expanded={open}
              className={cn(
                "min-h-11 w-full py-1 pr-1 text-left",
                indent ? "pl-7" : "pl-3",
                open ? "break-keep" : "truncate",
              )}
            >
              {label}
              {note ? (
                <span className="ml-1 text-meta font-normal text-muted-foreground">
                  {note}
                </span>
              ) : null}
            </button>
          ) : (
            <span className={indent ? "pl-7" : "pl-3"}>{label}</span>
          )}
        </th>
        <td className={cn(number, strong && "font-semibold")}>
          {row ? formatCompactWon(row.amount ?? 0) : "-"}
        </td>
        <td className={cn(number, quiet)}>{formatNumber(row?.quantity)}</td>
        {monthly ? (
          <td className={cn(number, quiet)}>{formatNumber(row?.slipCount)}</td>
        ) : null}
        <td className={cn(number, quiet, !monthly && averageCell)}>
          {formatNumber(row?.averageUnitPrice)}
        </td>
        {share == null ? null : (
          <td
            className={cn(number, shareCell, "text-sm text-muted-foreground")}
          >
            {formatPercent(share)}
          </td>
        )}
      </tr>
      {row && open ? (
        <tr className="bg-panel">
          <td colSpan={5} className="px-3 pb-3">
            <dl className="flex flex-wrap gap-x-4 text-[0.9375rem]">
              <Exact label="매출">{formatWon(row.amount)}</Exact>
              {monthly ? null : (
                <Exact label="전표">{formatNumber(row.slipCount)}건</Exact>
              )}
              {share == null ? null : (
                <Exact label="비중" className="@min-[22rem]:hidden">
                  {formatPercent(share)}
                </Exact>
              )}
              {genus ? <Exact label="속">{genus}</Exact> : null}
            </dl>
            {stats ? (
              <Button
                type="button"
                variant="outline"
                autoFocus={stats.returned}
                className="mt-2 h-11 w-full text-[0.9375rem]"
                onClick={stats.onOpen}
              >
                판매 통계 보기
              </Button>
            ) : null}
          </td>
        </tr>
      ) : null}
    </>
  );
}

function Exact({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex items-baseline gap-1.5", className)}>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
