import { DASHBOARD_HREF } from "../../lib/dashboardLinks";
import { formatCount } from "../../lib/dashboardView";
import type { DashboardSales } from "../../model/types";
import { DashboardMetric, DashboardPanel } from "./DashboardPanel";

export function SalesPanel({ sales }: { sales: DashboardSales }) {
  return (
    <DashboardPanel
      href={DASHBOARD_HREF.salesSlips}
      linkLabel="판매 전표"
      title="판매"
    >
      {/* Phones: amounts take a full line each, below the two counts. */}
      <div className="grid grid-cols-2 gap-2 max-sm:grid-flow-dense 2xl:gap-2.5">
        <DashboardMetric
          label="이번 달 완료 전표"
          unit="건"
          value={formatCount(sales.completedSlipCount)}
        />
        <DashboardMetric
          className="max-sm:col-span-2"
          label="이번 달 판매 금액"
          unit="원"
          value={formatCount(sales.salesAmount)}
        />
        <DashboardMetric
          label="작성중 (수량 예약)"
          unit="건"
          value={formatCount(sales.draftSlipCount)}
        />
        <DashboardMetric
          className="col-span-2 sm:hidden"
          label={`미입금 전체 · ${formatCount(sales.unpaidSlipCount)}건`}
          unit="원"
          value={formatCount(sales.unpaidAmount)}
        />
        <DashboardMetric
          className="max-sm:hidden"
          label={`미입금 전체 · ${formatCount(sales.unpaidAmount)}원`}
          unit="건"
          value={formatCount(sales.unpaidSlipCount)}
        />
      </div>
    </DashboardPanel>
  );
}
