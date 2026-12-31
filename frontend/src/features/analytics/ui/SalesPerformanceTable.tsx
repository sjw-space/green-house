import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import type { SalesPerformanceGroupBy } from "../lib/salesPerformanceRouteState";
import {
  formatNumber,
  formatPercent,
  formatWon,
  GROUP_BY_LABELS,
  genusColors,
  groupRowsByVariety,
  isUnspecifiedRow,
  partialMonthNote,
  rowLabel,
  shareOf,
  spansMultipleYears,
  specLabel,
  UNLINKED_VARIETY_LABEL,
  type VarietySection,
} from "../lib/salesPerformanceView";
import type { SalesPerformance, SalesPerformanceRow } from "../model/types";

const NAME_HEADERS: Record<SalesPerformanceGroupBy, string> = {
  ...GROUP_BY_LABELS,
  VARIETY_SPEC: "품종 · 규격",
};

export function SalesPerformanceTable({
  data,
  groupBy,
}: {
  data: SalesPerformance;
  groupBy: SalesPerformanceGroupBy;
}) {
  const rows = data.rows ?? [];
  const from = data.range?.from ?? "";
  const to = data.range?.to ?? "";
  const totalAmount = data.total?.amount ?? 0;
  const withShare = groupBy !== "MONTH";
  const withYear = spansMultipleYears(from, to);
  const colors = genusColors(rows);

  if (rows.length === 0) {
    return (
      <p className="flex flex-1 items-center justify-center rounded-md border border-border-subtle py-10 text-sm text-muted-foreground">
        조건에 맞는 판매 실적이 없습니다.
      </p>
    );
  }

  function cells(row: SalesPerformanceRow, emphasis = false) {
    return (
      <>
        <td className="px-2.5 py-1.5">{formatWon(row.amount)}</td>
        <td className="px-2.5 py-1.5">{formatNumber(row.quantity)}</td>
        <td className="px-2.5 py-1.5">{formatNumber(row.slipCount)}건</td>
        <td className="px-2.5 py-1.5">{formatWon(row.averageUnitPrice)}</td>
        {withShare ? (
          <td className="px-2.5 py-1.5">
            <ShareCell
              ratio={shareOf(row.amount, totalAmount)}
              color={
                groupBy === "GENUS" || groupBy === "VARIETY_SPEC"
                  ? colors.get(row.genus ?? null)
                  : undefined
              }
              strong={emphasis}
            />
          </td>
        ) : null}
      </>
    );
  }

  return (
    <div className="min-h-0 flex-1 overflow-auto rounded-md border border-border-subtle">
      <table className="w-full min-w-[34rem] border-separate border-spacing-0 text-xs tabular-nums [&_td]:border-b [&_td]:border-border-subtle [&_td]:text-right [&_th]:border-b [&_th]:border-border-subtle">
        <thead className="sticky top-0 z-10 bg-muted text-foreground-subtle">
          <tr>
            <th scope="col" className="px-2.5 py-2 text-left font-semibold">
              {NAME_HEADERS[groupBy]}
            </th>
            <th scope="col" className="px-2.5 py-2 text-right font-semibold">
              매출
            </th>
            <th scope="col" className="px-2.5 py-2 text-right font-semibold">
              판매 수량
            </th>
            <th scope="col" className="px-2.5 py-2 text-right font-semibold">
              전표
            </th>
            <th scope="col" className="px-2.5 py-2 text-right font-semibold">
              평균 단가
            </th>
            {withShare ? (
              <th scope="col" className="px-2.5 py-2 text-right font-semibold">
                비중
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {groupBy === "VARIETY_SPEC"
            ? groupRowsByVariety(rows, data.varietySubtotals ?? []).map(
                (section) => (
                  <VarietyRows
                    key={section.varietyId ?? "unlinked"}
                    color={colors.get(section.genus)}
                    section={section}
                    cells={cells}
                  />
                ),
              )
            : rows.map((row, index) => (
                <tr key={index}>
                  <th
                    scope="row"
                    className={cn(
                      "px-2.5 py-1.5 text-left font-normal",
                      isUnspecifiedRow(row, groupBy) && "text-muted-foreground",
                    )}
                  >
                    {groupBy === "VARIETY" ? (
                      <>
                        {rowLabel(row, groupBy)}
                        <GenusNote genus={row.genus} />
                      </>
                    ) : (
                      rowLabel(row, groupBy, withYear)
                    )}
                    {groupBy === "MONTH" && row.partialPeriod ? (
                      <span className="ml-1 text-muted-foreground">
                        ({partialMonthNote(row.month ?? "", from, to)})
                      </span>
                    ) : null}
                  </th>
                  {cells(row)}
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  );
}

function VarietyRows({
  color,
  section,
  cells,
}: {
  color?: string;
  section: VarietySection<SalesPerformanceRow>;
  cells: (row: SalesPerformanceRow, emphasis?: boolean) => ReactNode;
}) {
  const { varietyId, single, subtotal } = section;
  const onlySpec = single ? section.rows[0].spec : null;
  const heading = single ? section.rows[0] : subtotal;

  return (
    <>
      <tr className={single ? undefined : "bg-muted font-bold"}>
        <th
          scope={single ? "row" : "rowgroup"}
          className={cn(
            "px-2.5 py-1.5 text-left",
            single && "font-normal",
            varietyId === null && "text-muted-foreground",
          )}
        >
          <span aria-hidden="true" style={{ color }}>
            ●
          </span>{" "}
          {section.varietyName || UNLINKED_VARIETY_LABEL}
          {onlySpec ? ` ${onlySpec}` : null}
          <GenusNote genus={section.genus} />
        </th>
        {heading ? (
          cells(heading, !single)
        ) : (
          <td colSpan={5} className="px-2.5 py-1.5" />
        )}
      </tr>
      {single
        ? null
        : section.rows.map((row, index) => (
            <tr key={index}>
              <th
                scope="row"
                className={cn(
                  "py-1.5 pr-2.5 pl-7 text-left font-normal",
                  !row.spec && "text-muted-foreground",
                )}
              >
                {specLabel(row.spec)}
              </th>
              {cells(row)}
            </tr>
          ))}
    </>
  );
}

function GenusNote({ genus }: { genus?: string | null }) {
  return genus ? (
    <span className="ml-1 font-normal text-muted-foreground">{genus}</span>
  ) : null;
}

function ShareCell({
  ratio,
  color = "#16853b",
  strong,
}: {
  ratio: number;
  color?: string;
  strong: boolean;
}) {
  return (
    <span className="inline-flex items-center justify-end gap-1.5">
      <span
        aria-hidden="true"
        className="inline-block h-1.5 w-11 overflow-hidden rounded-full bg-neutral-soft"
      >
        <span
          className="block h-full"
          style={{
            width: `${Math.min(Math.max(ratio, 0), 1) * 100}%`,
            background: color,
          }}
        />
      </span>
      <span className={cn("w-11", strong && "font-bold")}>
        {formatPercent(ratio)}
      </span>
    </span>
  );
}
