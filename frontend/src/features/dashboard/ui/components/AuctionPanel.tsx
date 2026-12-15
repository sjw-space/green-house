import Link from "next/link";
import type { Route } from "next";
import { ATTENTION_HREF, DASHBOARD_HREF } from "../../lib/dashboardLinks";
import { formatCount } from "../../lib/dashboardView";
import type { DashboardAuction } from "../../model/types";
import { DashboardPanel } from "./DashboardPanel";

export function AuctionPanel({ auction }: { auction: DashboardAuction }) {
  const rows = [
    {
      label: "결과 대기",
      value: auction.waitingQuantity,
      unit: "분",
      href: DASHBOARD_HREF.auctionWaiting,
      emphasis: false,
    },
    {
      label: "검수 필요",
      value: auction.reviewRequiredLotCount,
      unit: "건",
      href: ATTENTION_HREF.AUCTION_REVIEW_REQUIRED,
      emphasis: auction.reviewRequiredLotCount > 0,
    },
    {
      label: "반환 대기",
      value: auction.returnPendingLotCount,
      unit: "건",
      href: ATTENTION_HREF.AUCTION_RETURN_PENDING,
      emphasis: false,
    },
  ];

  return (
    <DashboardPanel
      href={DASHBOARD_HREF.auction}
      linkLabel="경매 관리"
      title="경매"
    >
      <ul className="grid grid-cols-3 gap-2 2xl:grid-cols-1">
        {rows.map((row) => (
          <li key={row.label}>
            <Link
              className={`flex flex-col rounded-lg px-3 py-2 hover:brightness-[0.98] 2xl:flex-row 2xl:items-center 2xl:justify-between 2xl:px-4 2xl:py-2.5 ${row.emphasis ? "bg-[#fff6f6]" : "bg-[#f8faf8]"}`}
              href={row.href as Route}
            >
              <span className="text-[13px] text-muted-foreground 2xl:text-sm">
                {row.label}
              </span>
              <span
                className={`text-[21px] font-bold 2xl:text-2xl ${row.emphasis ? "text-[#b42318]" : "text-foreground"}`}
              >
                {formatCount(row.value)}
                <span className="ml-1 text-[13px] font-normal text-muted-foreground 2xl:text-sm">
                  {row.unit}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </DashboardPanel>
  );
}
