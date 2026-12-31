import { ProfileNameSection } from "@/features/auth";
import { PushSettingsSection } from "@/features/notifications";
import type { SettingsTab } from "@/shared/config/routes";
import { AuctionMatchingRulesSection } from "./ui/AuctionMatchingRulesSection";
import { FontScaleSettings } from "./ui/FontScaleSettings";
import { WorkTypeSettingsSection } from "./ui/WorkTypeSettingsSection";

export function SettingsRoutePage({
  activeTab,
  username,
}: {
  activeTab: SettingsTab;
  /** Signed-in account; null when authentication is off. */
  username: string | null;
}) {
  switch (activeTab) {
    case "font":
      return <FontScaleSettings />;
    case "profile":
      return <ProfileNameSection />;
    case "notifications":
      return <PushSettingsSection username={username} />;
    case "work-types":
      return (
        <div className="flex min-h-[24rem] flex-1 fit-screen:min-h-0">
          <WorkTypeSettingsSection />
        </div>
      );
    case "auction-matching":
      return (
        // Phones: the page scrolls as a whole instead of the rules pane.
        <div className="flex min-h-[32rem] flex-1 max-lg:flex-none fit-screen:min-h-0">
          <AuctionMatchingRulesSection />
        </div>
      );
  }
}
