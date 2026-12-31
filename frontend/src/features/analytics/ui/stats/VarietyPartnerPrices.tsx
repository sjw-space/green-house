import {
  formatNumber,
  formatWon,
  SALES_TYPE_LABELS,
} from "../../lib/salesPerformanceView";
import { priceDifference, priceScale } from "../../lib/varietyStatsView";
import type { VarietyPartnerPrice } from "../../model/types";
import { SALES_TYPE_COLORS } from "../SalesPerformanceSummary";
import { EmptyStats } from "./EmptyStats";

export function VarietyPartnerPrices({
  partners,
  average,
}: {
  partners: VarietyPartnerPrice[];
  average: number | null;
}) {
  if (partners.length === 0) return <EmptyStats>판매가 없습니다.</EmptyStats>;
  const position = priceScale(partners);

  return (
    <div className="flex flex-col gap-2 fit-screen:min-h-0 fit-screen:flex-1">
      <div className="fit-screen:min-h-0 fit-screen:flex-1 fit-screen:overflow-y-auto">
        <table className="w-full table-fixed text-xs tabular-nums">
          <thead className="sr-only">
            <tr>
              <th scope="col">판매처</th>
              <th scope="col">최저~최고 단가</th>
              <th scope="col">평균 단가</th>
              <th scope="col">전체 평균과 차이</th>
              <th scope="col">판매 수량</th>
            </tr>
          </thead>
          <tbody>
            {partners.map((partner) => {
              const name = partner.partnerName || "거래처 미확인";
              const low = position(partner.minUnitPrice ?? 0);
              const high = position(partner.maxUnitPrice ?? 0);
              const type = partner.salesType ?? "DIRECT";
              return (
                <tr key={`${partner.partnerId}-${type}`} className="h-8">
                  <th
                    scope="row"
                    title={name}
                    className="w-[24%] truncate pr-2 text-left font-semibold"
                  >
                    {name}
                  </th>
                  <td className="px-2">
                    <span className="sr-only">
                      {SALES_TYPE_LABELS[type]}{" "}
                      {formatWon(partner.minUnitPrice)}~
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
                  </td>
                  <td className="w-[17%] text-right font-bold">
                    {formatNumber(partner.averageUnitPrice)}
                  </td>
                  <td className="w-[13%] text-right text-foreground-subtle">
                    {priceDifference(partner.averageUnitPrice ?? 0, average)}
                  </td>
                  <td className="w-[13%] text-right text-muted-foreground">
                    {formatNumber(partner.quantity)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        점은 평균(
        <span aria-hidden="true" style={{ color: SALES_TYPE_COLORS.DIRECT }}>
          ●
        </span>{" "}
        일반{" "}
        <span aria-hidden="true" style={{ color: SALES_TYPE_COLORS.AUCTION }}>
          ●
        </span>{" "}
        경매), 회색 띠는 전표 품목별 최저~최고 단가, 점선은 전체 평균{" "}
        {formatWon(average)}입니다. 맨 오른쪽은 판매 수량입니다.
      </p>
    </div>
  );
}
