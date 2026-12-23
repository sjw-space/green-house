import Link from "next/link";
import { DASHBOARD_HREF, houseHref } from "../../lib/dashboardLinks";
import { formatCount, statusShares } from "../../lib/dashboardView";
import type { DashboardFarm, DashboardHouse } from "../../model/types";
import { DashboardMetric, DashboardPanel } from "./DashboardPanel";

const STATUS_LEGEND = [
  { key: "normal", label: "정상", color: "bg-[#2f8f4e]" },
  { key: "warning", label: "주의", color: "bg-[#e8a33a]" },
  { key: "abnormal", label: "이상", color: "bg-[#b42318]" },
] as const;

export function FarmStatusPanel({
  className,
  farm,
  houses,
}: {
  className?: string;
  farm: DashboardFarm;
  houses: DashboardHouse[];
}) {
  const counts = [
    farm.normalGroupCount,
    farm.warningGroupCount,
    farm.abnormalGroupCount,
  ];
  const shares = statusShares(farm);

  return (
    <DashboardPanel
      className={className}
      href={DASHBOARD_HREF.farmStatus}
      linkLabel="농장 현황"
      title="농장 상태"
    >
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 2xl:gap-2.5">
        <DashboardMetric
          label="동"
          unit="개"
          value={formatCount(farm.houseCount)}
        />
        <DashboardMetric
          label="다이"
          unit="개"
          value={formatCount(farm.physicalBedCount)}
        />
        <DashboardMetric
          label="논리 구역"
          unit="개"
          value={formatCount(farm.bedZoneCount)}
        />
        <DashboardMetric
          label="난 묶음"
          value={formatCount(farm.orchidGroupCount)}
        />
        <DashboardMetric
          className="max-sm:col-span-2"
          label="총 수량 (분)"
          value={formatCount(farm.totalQuantity)}
        />
      </div>

      <div>
        <div className="mb-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px] 2xl:text-sm">
          <span className="font-bold">난 묶음 상태</span>
          {STATUS_LEGEND.map((status, index) => (
            <span key={status.key} className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className={`h-2.5 w-2.5 rounded-sm ${status.color}`}
              />
              {status.label} {formatCount(counts[index])}
            </span>
          ))}
        </div>
        <div
          aria-hidden="true"
          className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-[#eef1ef] 2xl:h-3"
        >
          {shares
            ? STATUS_LEGEND.map((status, index) =>
                counts[index] > 0 ? (
                  <div
                    key={status.key}
                    className={`min-w-1.5 ${status.color}`}
                    style={{ flexGrow: shares[index] }}
                  />
                ) : null,
              )
            : null}
        </div>
      </div>

      <h3 className="text-[15px] font-bold 2xl:text-base">
        동별 현황
        <span className="ml-1.5 text-xs font-normal text-muted-foreground 2xl:text-[13px]">
          · 주의·이상 건수
        </span>
      </h3>
      <ul className="grid flex-1 auto-rows-fr grid-cols-3 gap-2 sm:grid-cols-5 2xl:gap-2.5 fit-screen:min-h-0">
        {houses.map((house) => (
          <li key={house.houseId} className="min-h-14">
            <Link
              className="flex h-full flex-col justify-center gap-1 rounded-lg border border-border bg-white px-2 py-1.5 hover:bg-secondary max-sm:px-1.5 2xl:px-3.5"
              href={houseHref(house.firstPhysicalBedId)}
            >
              <span className="flex items-baseline justify-between gap-1">
                <span className="text-[17px] font-bold 2xl:text-xl">
                  {house.houseNumber}동
                </span>
                <span className="text-xs text-muted-foreground 2xl:text-[13px]">
                  {formatCount(house.orchidGroupCount)}
                  <span className="hidden 2xl:inline">묶음</span>
                </span>
              </span>
              <span className="flex gap-1.5 text-[13px] max-sm:flex-wrap max-sm:gap-y-0 2xl:gap-2.5 2xl:text-sm">
                <HouseCount
                  className="text-[#8a4b00]"
                  count={house.warningGroupCount}
                  label="주의"
                />
                <HouseCount
                  className="text-[#b42318]"
                  count={house.abnormalGroupCount}
                  label="이상"
                />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </DashboardPanel>
  );
}

function HouseCount({
  className,
  count,
  label,
}: {
  className: string;
  count: number;
  label: string;
}) {
  return (
    <span
      className={`whitespace-nowrap ${count > 0 ? `font-bold ${className}` : "text-[#6b776f]"}`}
    >
      {label} {formatCount(count)}
    </span>
  );
}
