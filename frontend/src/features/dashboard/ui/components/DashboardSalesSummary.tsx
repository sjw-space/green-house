import Link from "next/link";
import type { Route } from "next";
import { DASHBOARD_HREF } from "../../lib/dashboardLinks";
import { formatCount } from "../../lib/dashboardView";
import type { DashboardAuction, DashboardSales } from "../../model/types";
import {
  DashboardFigure,
  DashboardFigures,
  DashboardSection,
  dashboardTable,
} from "./DashboardSection";

/** Draft slips, reviews and returns are not repeated here: they are on the list of what to do. */
export function DashboardSalesSummary({
  auction,
  sales,
}: {
  auction: DashboardAuction;
  sales: DashboardSales;
}) {
  return (
    <DashboardSection
      links={[
        { href: DASHBOARD_HREF.salesSlips, label: "판매 전표" },
        { href: DASHBOARD_HREF.auction, label: "경매 관리" },
      ]}
      title="판매·경매"
    >
      <DashboardFigures>
        <DashboardFigure
          label="이번 달 판매 금액"
          unit="원"
          value={formatCount(sales.salesAmount)}
        />
        <DashboardFigure
          label="이번 달 완료 전표"
          unit="건"
          value={formatCount(sales.completedSlipCount)}
        />
        <DashboardFigure
          label="미입금 전체"
          note={`${formatCount(sales.unpaidAmount)}원`}
          unit="건"
          value={formatCount(sales.unpaidSlipCount)}
        />
        <DashboardFigure
          label={
            <Link
              className={dashboardTable.link}
              href={DASHBOARD_HREF.auctionWaiting as Route}
            >
              경매 결과 대기
            </Link>
          }
          tone={auction.waitingQuantity > 0 ? "info" : undefined}
          unit="분"
          value={formatCount(auction.waitingQuantity)}
        />
      </DashboardFigures>
    </DashboardSection>
  );
}
