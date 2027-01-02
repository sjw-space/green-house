import { cn } from "@/shared/lib/cn";
import { formatNumber, formatWon } from "../../lib/salesPerformanceView";
import { priceDifference, priceScale } from "../../lib/varietyStatsView";
import type { VarietyPartnerPrice } from "../../model/types";
import { EmptyStats } from "../stats/EmptyStats";
import { PartnerPriceRange } from "../stats/PartnerPriceRange";
import {
  phoneStatsNoteClass,
  phoneStatsNumberClass as number,
  phoneStatsTableClass,
} from "./phoneStatsTable";

export function MobileVarietyPartnerPrices({
  partners,
  average,
}: {
  partners: VarietyPartnerPrice[];
  average: number | null;
}) {
  if (partners.length === 0) return <EmptyStats>판매가 없습니다.</EmptyStats>;
  const position = priceScale(partners);
  // Larger letters leave no room for it; the average is beside it anyway.
  const difference = "@max-[22rem]:hidden";

  return (
    <>
      <table className={phoneStatsTableClass}>
        <thead>
          <tr>
            <th scope="col" className="pl-3 text-left">
              판매처
            </th>
            <th scope="col" className="w-22 px-0 text-left">
              최저~최고
            </th>
            <th scope="col" className={cn(number, "w-16")}>
              평균
            </th>
            <th scope="col" className={cn(number, difference, "w-13")}>
              차이
            </th>
            <th scope="col" className={cn(number, "w-14")}>
              수량
            </th>
          </tr>
        </thead>
        <tbody>
          {partners.map((partner) => (
            <tr key={`${partner.partnerId}-${partner.salesType ?? "DIRECT"}`}>
              <th
                scope="row"
                className="py-1 pr-1 pl-3 text-left leading-5 font-normal break-keep"
              >
                {partner.partnerName || "거래처 미확인"}
              </th>
              <td className="px-1.5">
                <PartnerPriceRange
                  average={average}
                  partner={partner}
                  position={position}
                />
              </td>
              <td className={cn(number, "font-semibold")}>
                {formatNumber(partner.averageUnitPrice)}
              </td>
              <td
                className={cn(
                  number,
                  difference,
                  "text-sm text-muted-foreground",
                )}
              >
                {priceDifference(partner.averageUnitPrice ?? 0, average)}
              </td>
              <td className={number}>{formatNumber(partner.quantity)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className={phoneStatsNoteClass}>
        점은 평균(초록 일반, 파랑 경매), 띠는 최저~최고, 점선은 전체 평균{" "}
        {formatWon(average)}
      </p>
    </>
  );
}
