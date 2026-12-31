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
import {
  UNSPECIFIED_SPEC,
  varietyStatsKey,
  type OpenVarietyStats,
} from "../lib/varietyStatsRouteState";
import type { SalesPerformance, SalesPerformanceRow } from "../model/types";

const NAME_HEADERS: Record<SalesPerformanceGroupBy, string> = {
  ...GROUP_BY_LABELS,
  VARIETY_SPEC: "품종 · 규격",
};

export function SalesPerformanceTable({
  data,
  groupBy,
  returnedStatsKey,
  onOpenStats,
}: {
  data: SalesPerformance;
  groupBy: SalesPerformanceGroupBy;
  /** 통계에서 돌아왔을 때 초점과 스크롤을 되돌릴 행. */
  returnedStatsKey: string | null;
  onOpenStats: OpenVarietyStats;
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
                    returnedStatsKey={returnedStatsKey}
                    onOpenStats={onOpenStats}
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
                        <StatsLink
                          varietyId={row.varietyId ?? null}
                          returnedStatsKey={returnedStatsKey}
                          onOpenStats={onOpenStats}
                        >
                          {rowLabel(row, groupBy)}
                        </StatsLink>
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
  returnedStatsKey,
  onOpenStats,
}: {
  color?: string;
  section: VarietySection<SalesPerformanceRow>;
  cells: (row: SalesPerformanceRow, emphasis?: boolean) => ReactNode;
  returnedStatsKey: string | null;
  onOpenStats: OpenVarietyStats;
}) {
  const { varietyId, single, subtotal } = section;
  const links = { varietyId, returnedStatsKey, onOpenStats };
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
          <StatsLink {...links}>
            {section.varietyName || UNLINKED_VARIETY_LABEL}
            {onlySpec ? ` ${onlySpec}` : null}
          </StatsLink>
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
                <StatsLink {...links} spec={row.spec || UNSPECIFIED_SPEC}>
                  {specLabel(row.spec)}
                </StatsLink>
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

/** 누르면 판매 통계를 여는 이름. 품종 관리에 연결되지 않은 행은 글자로만 둔다. */
function StatsLink({
  varietyId,
  spec = "",
  returnedStatsKey,
  onOpenStats,
  children,
}: {
  varietyId: number | null;
  spec?: string;
  returnedStatsKey: string | null;
  onOpenStats: OpenVarietyStats;
  children: ReactNode;
}) {
  if (varietyId === null) return <>{children}</>;
  return (
    <button
      type="button"
      autoFocus={varietyStatsKey(varietyId, spec) === returnedStatsKey}
      className="rounded-sm text-left underline decoration-input underline-offset-2 hover:text-primary-strong hover:decoration-current focus-visible:outline-2 focus-visible:outline-primary-strong"
      onClick={() => onOpenStats(varietyId, spec)}
    >
      {children}
    </button>
  );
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
