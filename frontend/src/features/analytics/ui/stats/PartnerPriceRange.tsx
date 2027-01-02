import {
  formatWon,
  SALES_TYPE_COLORS,
  SALES_TYPE_LABELS,
} from "../../lib/salesPerformanceView";
import type { VarietyPartnerPrice } from "../../model/types";

/** 판매처 하나의 최저~최고 단가 띠와 평균 점. 점선은 전체 평균이다. */
export function PartnerPriceRange({
  average,
  partner,
  position,
}: {
  average: number | null;
  partner: VarietyPartnerPrice;
  /** 단가를 공통 축의 위치(0~100)로 바꾼다. */
  position: (price: number) => number;
}) {
  const type = partner.salesType ?? "DIRECT";
  const low = position(partner.minUnitPrice ?? 0);
  const high = position(partner.maxUnitPrice ?? 0);
  return (
    <>
      <span className="sr-only">
        {SALES_TYPE_LABELS[type]} {formatWon(partner.minUnitPrice)}~
        {formatWon(partner.maxUnitPrice)}
      </span>
      <span
        aria-hidden="true"
        title={`${formatWon(partner.minUnitPrice)} ~ ${formatWon(partner.maxUnitPrice)}`}
        className="relative block h-6"
      >
        {average === null ? null : (
          <span
            className="absolute inset-y-0 border-l border-dashed border-muted-foreground"
            style={{ left: `${position(average)}%` }}
          />
        )}
        <span
          className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-input"
          style={{
            left: `${low}%`,
            width: `max(${high - low}%, 6px)`,
          }}
        />
        <span
          className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white"
          style={{
            left: `${position(partner.averageUnitPrice ?? 0)}%`,
            background: SALES_TYPE_COLORS[type],
          }}
        />
      </span>
    </>
  );
}
