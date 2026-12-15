import { getDashboardOverview } from "./api/dashboardApi";
import { AttentionPanel } from "./ui/components/AttentionPanel";
import { AuctionPanel } from "./ui/components/AuctionPanel";
import { FarmStatusPanel } from "./ui/components/FarmStatusPanel";
import { SalesPanel } from "./ui/components/SalesPanel";
import { WorkPanel } from "./ui/components/WorkPanel";

export async function DashboardPage() {
  const overview = await getDashboardOverview();

  return (
    <main className="flex flex-col gap-3 2xl:gap-4 fit-screen:min-h-0">
      <AttentionPanel items={overview.attention} />
      <section className="grid gap-3 lg:grid-cols-[minmax(0,600px)_minmax(0,1fr)] lg:grid-rows-[auto_auto_minmax(0,1fr)] 2xl:grid-cols-[minmax(0,820px)_minmax(0,1fr)_minmax(0,1fr)] 2xl:grid-rows-[auto_minmax(0,1fr)] 2xl:gap-4 fit-screen:min-h-0 fit-screen:flex-1">
        <FarmStatusPanel
          className="lg:row-span-3 2xl:row-span-2 fit-screen:min-h-0"
          farm={overview.farm}
          houses={overview.houses}
        />
        <SalesPanel sales={overview.sales} />
        <AuctionPanel auction={overview.auction} />
        <WorkPanel
          className="2xl:col-span-2 fit-screen:min-h-0"
          work={overview.work}
        />
      </section>
    </main>
  );
}
