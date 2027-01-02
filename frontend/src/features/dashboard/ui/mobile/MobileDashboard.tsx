import type { DashboardOverview } from "../../model/types";
import { AttentionPanel } from "./AttentionPanel";
import { AuctionPanel } from "./AuctionPanel";
import { FarmStatusPanel } from "./FarmStatusPanel";
import { SalesPanel } from "./SalesPanel";
import { WorkPanel } from "./WorkPanel";

/** Phones and upright tablets: one card after another. */
export function MobileDashboard({ overview }: { overview: DashboardOverview }) {
  return (
    <main className="flex flex-col gap-3">
      <AttentionPanel items={overview.attention} />
      <section className="grid gap-3">
        <FarmStatusPanel farm={overview.farm} houses={overview.houses} />
        <SalesPanel sales={overview.sales} />
        <AuctionPanel auction={overview.auction} />
        <WorkPanel work={overview.work} />
      </section>
    </main>
  );
}
