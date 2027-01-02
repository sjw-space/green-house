import type { DashboardOverview } from "../model/types";
import { DashboardAttentionList } from "./components/DashboardAttentionList";
import { DashboardFarmSummary } from "./components/DashboardFarmSummary";
import { DashboardSalesSummary } from "./components/DashboardSalesSummary";
import { DashboardWorkTable } from "./components/DashboardWorkTable";

/** What is left to do today on the left, how the farm stands on the right. */
export function DashboardScreen({ overview }: { overview: DashboardOverview }) {
  return (
    <main
      data-flush
      className="grid h-full min-h-0 grid-cols-[minmax(0,1fr)_25rem] bg-white xl:grid-cols-[minmax(0,1fr)_28.75rem]"
    >
      <div className="flex min-h-0 min-w-0 flex-col overflow-y-auto">
        <DashboardAttentionList overview={overview} />
        <DashboardWorkTable work={overview.work} />
      </div>
      <div className="min-h-0 min-w-0 overflow-y-auto border-l border-border-strong">
        <DashboardSalesSummary
          sales={overview.sales}
          auction={overview.auction}
        />
        <DashboardFarmSummary farm={overview.farm} houses={overview.houses} />
      </div>
    </main>
  );
}
