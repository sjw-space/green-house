import type { CSSProperties, ReactNode } from "react";
import {
  formatCompactWon,
  formatNumber,
  formatWon,
  SALES_TYPE_LABELS,
  shareOf,
} from "../lib/salesPerformanceView";
import type { SalesPerformanceTotal } from "../model/types";

/** 차트 SVG fill에도 쓰므로 CSS 변수 대신 테마 색 값을 쓴다(success·info). */
export const SALES_TYPE_COLORS = {
  DIRECT: "#16853b",
  AUCTION: "#286aa6",
} as const;

export function SalesPerformanceSummary({
  total,
  netOfCommission,
}: {
  total: SalesPerformanceTotal;
  netOfCommission: boolean;
}) {
  const amount = total.amount ?? 0;
  const byType = (total.bySalesType ?? []).filter(
    (row) => row.salesType != null,
  );

  return (
    <section
      aria-label="합계"
      className="grid grid-cols-3 gap-2 md:grid-cols-[1.4fr_1fr_1fr_1fr]"
    >
      <Card
        label="매출"
        badge={netOfCommission ? "경매 수수료 차감 추정" : undefined}
        className="col-span-3 md:col-span-1"
      >
        <strong className="text-xl leading-tight tabular-nums">
          {formatWon(amount)}
        </strong>
        <div
          aria-hidden="true"
          className="flex h-1.5 overflow-hidden rounded-full bg-neutral-soft"
        >
          {byType.map((row) => (
            <span
              key={row.salesType}
              style={{
                width: `${Math.max(shareOf(row.amount, amount), 0) * 100}%`,
                background: SALES_TYPE_COLORS[row.salesType!],
              }}
            />
          ))}
        </div>
        <p className="flex min-h-4 flex-wrap gap-x-3 text-xs text-muted-foreground">
          {byType.map((row) => (
            <span key={row.salesType}>
              <span
                aria-hidden="true"
                style={{ color: SALES_TYPE_COLORS[row.salesType!] }}
              >
                ●
              </span>{" "}
              {SALES_TYPE_LABELS[row.salesType!]}{" "}
              {formatCompactWon(row.amount ?? 0)}
            </span>
          ))}
        </p>
      </Card>
      <Card label="판매 수량" note="경매는 낙찰 수량">
        <SmallValue>{formatNumber(total.quantity ?? 0)}</SmallValue>
      </Card>
      <Card
        label="전표"
        note={byType
          .map(
            (row) =>
              `${SALES_TYPE_LABELS[row.salesType!]} ${formatNumber(row.slipCount ?? 0)}`,
          )
          .join(" · ")}
      >
        <SmallValue>{`${formatNumber(total.slipCount ?? 0)}건`}</SmallValue>
      </Card>
      <Card label="평균 단가" note="매출 ÷ 판매 수량">
        <SmallValue>{formatWon(total.averageUnitPrice)}</SmallValue>
      </Card>
    </section>
  );
}

/** Phones put the three small cards in one row, so a long value shrinks to its card instead of being cut. */
function SmallValue({ children }: { children: string }) {
  // A digit is about 0.62em wide; the rest is room for the wider unit.
  const fit = 100 / (children.length * 0.62 + 0.5);
  return (
    <span className="@container block">
      <strong
        className="block text-xl leading-tight whitespace-nowrap tabular-nums max-md:text-[length:min(1rem,var(--fit))]"
        style={{ "--fit": `${fit.toFixed(1)}cqi` } as CSSProperties}
      >
        {children}
      </strong>
    </span>
  );
}

function Card({
  label,
  badge,
  note,
  className = "",
  children,
}: {
  label: string;
  badge?: string;
  note?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={`flex min-w-0 flex-col gap-1.5 rounded-lg border border-border bg-white px-3 py-2.5 md:min-h-25 ${className}`}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-semibold text-foreground-subtle">
          {label}
        </span>
        {badge ? (
          <span className="text-xs font-semibold text-warning">{badge}</span>
        ) : null}
      </div>
      {children}
      {note !== undefined ? (
        <span className="min-h-4 text-xs text-muted-foreground max-md:hidden">
          {note}
        </span>
      ) : null}
    </div>
  );
}
