"use client";

import { useMobileLayout } from "@/shared/lib/useMobileLayout";
import { TabError } from "@/shared/ui/TabLayout";
import { MobileSalesPerformance } from "./mobile/MobileSalesPerformance";
import { SalesPerformanceConditions } from "./SalesPerformanceConditions";
import { SalesPerformanceReport } from "./SalesPerformanceReport";
import { SalesPerformanceTotals } from "./SalesPerformanceTotals";
import { VarietyStatsPage } from "./stats/VarietyStatsPage";
import {
  useSalesPerformanceScreen,
  type SalesPerformanceScreen,
} from "./useSalesPerformanceScreen";

export function SalesPerformancePage() {
  // The chart value survives a tablet rotating across the phone breakpoint.
  const screen = useSalesPerformanceScreen();
  const mobile = useMobileLayout();
  if (screen.stats)
    return (
      <VarietyStatsPage
        list={screen.state}
        stats={screen.stats}
        onChange={screen.changeStats}
        onClose={() => screen.navigate(screen.state)}
      />
    );
  if (mobile === null) return null;
  return mobile ? (
    <MobileSalesPerformance screen={screen} />
  ) : (
    <DesktopSalesPerformance screen={screen} />
  );
}

function DesktopSalesPerformance({
  screen,
}: {
  screen: SalesPerformanceScreen;
}) {
  const { state, data, navigate } = screen;
  const range = data?.range;

  return (
    <main
      data-flush
      className="flex h-full min-h-0 flex-col overflow-y-auto bg-white"
    >
      <SalesPerformanceConditions
        key={JSON.stringify(state)}
        state={state}
        preset={screen.activePreset}
        appliedFrom={range?.from ?? state.from}
        appliedTo={range?.to ?? state.to}
        commissionRate={data?.auctionCommissionRate}
        filterOptions={screen.filterOptions}
        loading={screen.loading}
        onChange={navigate}
        onPresetChange={screen.selectPreset}
      />
      <TabError message={screen.error} />
      {data ? (
        <>
          <SalesPerformanceTotals
            total={data.total ?? {}}
            netOfCommission={data.auctionAmount === "NET_OF_COMMISSION"}
          />
          <SalesPerformanceReport
            data={data}
            groupBy={state.groupBy}
            chartMetric={screen.chartMetric}
            loading={screen.loading}
            onChartMetricChange={screen.setChartMetric}
            onGroupByChange={(groupBy) => navigate({ ...state, groupBy })}
            returnedStatsKey={screen.returnedStatsKey}
            onOpenStats={screen.openStats}
          />
        </>
      ) : null}
    </main>
  );
}
