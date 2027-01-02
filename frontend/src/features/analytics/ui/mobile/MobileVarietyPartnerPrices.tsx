import {
  formatNumber,
  formatWon,
  SALES_TYPE_COLORS,
} from "../../lib/salesPerformanceView";
import { priceDifference, priceScale } from "../../lib/varietyStatsView";
import type { VarietyPartnerPrice } from "../../model/types";
import { EmptyStats } from "../stats/EmptyStats";
import { PartnerPriceRange } from "../stats/PartnerPriceRange";

export function MobileVarietyPartnerPrices({
  partners,
  average,
}: {
  partners: VarietyPartnerPrice[];
  average: number | null;
}) {
  if (partners.length === 0) return <EmptyStats>판매가 없습니다.</EmptyStats>;
  const position = priceScale(partners);

  return (
    <div className="flex flex-col gap-2">
      <div className="fit-screen:min-h-0">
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
                    <PartnerPriceRange
                      average={average}
                      partner={partner}
                      position={position}
                    />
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
