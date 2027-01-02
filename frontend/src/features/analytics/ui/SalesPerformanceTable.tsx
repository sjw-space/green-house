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
import { ColorDot } from "./ColorDot";
import { wideTable } from "./tableClasses";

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

  if (rows.length === 0) {
    return (
      <p className="flex flex-1 items-center justify-center py-10 pr-5 text-sm text-muted-foreground">
        조건에 맞는 판매 실적이 없습니다.
      </p>
    );
  }

  function cells(row: SalesPerformanceRow) {
    return (
      <>
        <td className={wideTable.number}>{formatWon(row.amount)}</td>
        <td className={wideTable.number}>{formatNumber(row.quantity)}</td>
        <td className={wideTable.number}>{formatNumber(row.slipCount)}건</td>
        <td className={wideTable.number}>{formatWon(row.averageUnitPrice)}</td>
        {withShare ? (
          <td className={wideTable.number}>
            {formatPercent(shareOf(row.amount, totalAmount))}
          </td>
        ) : null}
      </>
    );
  }

  const columns = ["매출", "판매 수량", "전표", "평균 단가"];
  if (withShare) columns.push("비중");

  return (
    <div className="table-scroll min-h-0 flex-1 overflow-auto pr-5 pb-3">
      <table className={wideTable.table}>
        <thead>
          <tr>
            <th scope="col" className={wideTable.noHead}>
              No.
            </th>
            <th scope="col" className={wideTable.nameHead}>
              {NAME_HEADERS[groupBy]}
            </th>
            {columns.map((column) => (
              <th
                key={column}
                scope="col"
                className={cn(wideTable.numberHead, "whitespace-nowrap")}
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        {groupBy === "VARIETY_SPEC" ? (
          <VarietySections
            data={data}
            cells={cells}
            returnedStatsKey={returnedStatsKey}
            onOpenStats={onOpenStats}
          />
        ) : (
          <tbody>
            {rows.map((row, index) => (
              <tr key={index}>
                <td className={wideTable.no}>{index + 1}</td>
                <th
                  scope="row"
                  className={cn(
                    wideTable.name,
                    isUnspecifiedRow(row, groupBy)
                      ? "font-normal text-muted-foreground"
                      : "font-semibold",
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
                    <span className="ml-1.5 font-normal text-muted-foreground">
                      ({partialMonthNote(row.month ?? "", from, to)})
                    </span>
                  ) : null}
                </th>
                {cells(row)}
              </tr>
            ))}
          </tbody>
        )}
      </table>
    </div>
  );
}

type Cells = (row: SalesPerformanceRow) => ReactNode;

function VarietySections({
  data,
  ...props
}: {
  data: SalesPerformance;
  cells: Cells;
  returnedStatsKey: string | null;
  onOpenStats: OpenVarietyStats;
}) {
  const rows = data.rows ?? [];
  const colors = genusColors(rows);
  return groupRowsByVariety(rows, data.varietySubtotals ?? []).map(
    (section, index) => (
      <VarietyRows
        key={section.varietyId ?? "unlinked"}
        color={colors.get(section.genus)}
        number={index + 1}
        section={section}
        {...props}
      />
    ),
  );
}

/** 품종 하나. 규격이 여럿이면 소계 아래에 규격을 들여 쓰고, 하나면 한 줄로 합친다. */
function VarietyRows({
  color,
  number,
  section,
  cells,
  returnedStatsKey,
  onOpenStats,
}: {
  color?: string;
  number: number;
  section: VarietySection<SalesPerformanceRow>;
  cells: Cells;
  returnedStatsKey: string | null;
  onOpenStats: OpenVarietyStats;
}) {
  const { varietyId, single, subtotal } = section;
  const links = { varietyId, returnedStatsKey, onOpenStats };
  const onlySpec = single ? section.rows[0].spec : null;
  const heading = single ? section.rows[0] : subtotal;

  return (
    <tbody>
      <tr className={single ? undefined : "font-semibold"}>
        <td className={cn(wideTable.no, "font-normal")}>{number}</td>
        <th
          scope={single ? "row" : "rowgroup"}
          className={cn(
            wideTable.name,
            varietyId === null
              ? "font-normal text-muted-foreground"
              : "font-semibold",
          )}
        >
          <ColorDot color={color} />
          <StatsLink {...links}>
            {section.varietyName || UNLINKED_VARIETY_LABEL}
            {onlySpec ? ` ${onlySpec}` : null}
          </StatsLink>
          <GenusNote genus={section.genus} />
        </th>
        {heading ? (
          cells(heading)
        ) : (
          <td colSpan={5} className={wideTable.number} />
        )}
      </tr>
      {single
        ? null
        : section.rows.map((row, index) => (
            <tr key={index}>
              <td className={wideTable.no} />
              <th
                scope="row"
                className={cn(
                  wideTable.name,
                  "pl-6 font-normal",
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
    </tbody>
  );
}

function GenusNote({ genus }: { genus?: string | null }) {
  return genus ? (
    <>
      {" "}
      <span className="font-normal text-muted-foreground">{genus}</span>
    </>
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
      className="rounded-sm text-left text-primary-strong underline decoration-primary/40 underline-offset-3 hover:decoration-current focus-visible:outline-2 focus-visible:outline-primary-strong"
      onClick={() => onOpenStats(varietyId, spec)}
    >
      {children}
    </button>
  );
}
