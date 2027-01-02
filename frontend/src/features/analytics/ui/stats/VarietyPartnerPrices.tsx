import { cn } from "@/shared/lib/cn";
import { formatNumber, formatWon } from "../../lib/salesPerformanceView";
import { priceDifference, priceScale } from "../../lib/varietyStatsView";
import type { VarietyPartnerPrice } from "../../model/types";
import { wideTable } from "../tableClasses";
import { EmptyStats } from "./EmptyStats";
import { PartnerPriceRange } from "./PartnerPriceRange";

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
    <>
      <div className="table-scroll -mr-5 min-h-0 overflow-y-auto pr-5">
        <table className={wideTable.table}>
          <thead>
            <tr>
              <th scope="col" className={wideTable.noHead}>
                No.
              </th>
              <th scope="col" className={wideTable.nameHead}>
                판매처
              </th>
              <th scope="col" className={cn(wideTable.nameHead, "w-2/5")}>
                최저~최고 단가
              </th>
              {["평균", "차이", "수량"].map((label) => (
                <th
                  key={label}
                  scope="col"
                  className={cn(wideTable.numberHead, "w-13")}
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {partners.map((partner, index) => (
              <tr key={`${partner.partnerId}-${partner.salesType}`}>
                <td className={wideTable.no}>{index + 1}</td>
                <th scope="row" className={cn(wideTable.name, "font-semibold")}>
                  {partner.partnerName || "거래처 미확인"}
                </th>
                <td className={cn(wideTable.name, "px-4")}>
                  <PartnerPriceRange
                    average={average}
                    partner={partner}
                    position={position}
                  />
                </td>
                <td className={cn(wideTable.number, "font-semibold")}>
                  {formatNumber(partner.averageUnitPrice)}
                </td>
                <td className={wideTable.number}>
                  {priceDifference(partner.averageUnitPrice ?? 0, average)}
                </td>
                <td className={wideTable.number}>
                  {formatNumber(partner.quantity)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="shrink-0 pt-1.5 text-meta break-keep text-muted-foreground">
        점은 평균, 회색 띠는 전표 품목별 최저~최고, 점선은 전체 평균{" "}
        {formatWon(average)}
      </p>
    </>
  );
}
