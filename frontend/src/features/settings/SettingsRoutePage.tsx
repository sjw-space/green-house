import { PushSettingsSection } from "@/features/notifications";
import type { SettingsTab } from "@/shared/config/routes";
import { AuctionMatchingRulesSection } from "./ui/AuctionMatchingRulesSection";
import { FontScaleSettings } from "./ui/FontScaleSettings";
import { WorkTypeSettingsSection } from "./ui/WorkTypeSettingsSection";

export function SettingsRoutePage({ activeTab }: { activeTab: SettingsTab }) {
  switch (activeTab) {
    case "font":
      return <FontScaleSettings />;
    case "notifications":
      return <PushSettingsSection />;
    case "work-types":
      return (
        <div className="flex min-h-[24rem] flex-1 fit-screen:min-h-0">
          <WorkTypeSettingsSection />
        </div>
      );
    case "auction-matching":
      return (
        <div className="flex min-h-[32rem] flex-1 fit-screen:min-h-0">
          <AuctionMatchingRulesSection />
        </div>
      );
  }
}
