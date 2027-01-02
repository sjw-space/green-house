import Link from "next/link";
import { cn } from "@/shared/lib/cn";
import { DASHBOARD_HREF, houseHref } from "../../lib/dashboardLinks";
import { formatCount } from "../../lib/dashboardView";
import type { DashboardFarm, DashboardHouse } from "../../model/types";
import {
  DashboardFigure,
  DashboardFigures,
  DashboardSection,
  dashboardTable as t,
} from "./DashboardSection";

export function DashboardFarmSummary({
  farm,
  houses,
}: {
  farm: DashboardFarm;
  houses: DashboardHouse[];
}) {
  return (
    <DashboardSection
      className="border-t border-border-strong"
      links={[{ href: DASHBOARD_HREF.farmStatus, label: "농장 현황" }]}
      title="농장"
    >
      <DashboardFigures>
        <DashboardFigure
          label="동 · 다이 · 논리 구역"
          unit="개"
          value={[farm.houseCount, farm.physicalBedCount, farm.bedZoneCount]
            .map(formatCount)
            .join(" · ")}
        />
        <DashboardFigure
          label="난 묶음"
          note={`정상 ${formatCount(farm.normalGroupCount)} · 주의 ${formatCount(farm.warningGroupCount)} · 이상 ${formatCount(farm.abnormalGroupCount)}`}
          unit="개"
          value={formatCount(farm.orchidGroupCount)}
        />
        <DashboardFigure
          label="총 수량"
          unit="분"
          value={formatCount(farm.totalQuantity)}
        />
      </DashboardFigures>
      <div className="px-5 pb-3">
        <table className={t.table}>
          <thead>
            <tr className="text-left">
              <th className={t.noHead} scope="col">
                No.
              </th>
              <th className={t.head} scope="col">
                동
              </th>
              <th className={`${t.head} w-20 text-right`} scope="col">
                난 묶음
              </th>
              <th className={`${t.head} w-15 text-right`} scope="col">
                주의
              </th>
              <th className={`${t.head} w-15 text-right`} scope="col">
                이상
              </th>
            </tr>
          </thead>
          <tbody>
            {houses.map((house, index) => (
              <tr key={house.houseId}>
                <td className={t.no}>{index + 1}</td>
                <td className={t.cell}>
                  <Link
                    className={`font-semibold ${t.link}`}
                    href={houseHref(house.firstPhysicalBedId)}
                  >
                    {house.houseNumber}동
                  </Link>
                </td>
                <td className={`${t.cell} text-right`}>
                  {formatCount(house.orchidGroupCount)}
                </td>
                <LeftToDo count={house.warningGroupCount} tone="text-warning" />
                <LeftToDo
                  count={house.abnormalGroupCount}
                  tone="text-destructive"
                />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DashboardSection>
  );
}

function LeftToDo({ count, tone }: { count: number; tone: string }) {
  return (
    <td
      className={cn(
        t.cell,
        "text-right",
        count > 0 ? `font-semibold ${tone}` : "text-muted-foreground",
      )}
    >
      {formatCount(count)}
    </td>
  );
}
