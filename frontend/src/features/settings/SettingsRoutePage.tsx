import { ProfileNameSection } from "@/features/auth";
import { PushSettingsSection } from "@/features/notifications";
import {
  SETTINGS_ROUTE,
  SETTINGS_TABS,
  type SettingsTab,
} from "@/shared/config/routes";
import { PhoneBack } from "@/shared/ui/PhoneTopBar";
import { AuctionMatchingRulesSection } from "./ui/AuctionMatchingRulesSection";
import { FontScaleSettings } from "./ui/FontScaleSettings";
import { SettingsList } from "./ui/SettingsList";
import { WorkTypeSettingsSection } from "./ui/WorkTypeSettingsSection";

/** Wide screens: the list of settings on the left, the picked one on the right. */
export function SettingsRoutePage({
  activeTab,
  tabs,
  username,
}: {
  activeTab: SettingsTab;
  /** The settings this user may open. */
  tabs: SettingsTab[];
  /** Signed-in account; null when authentication is off. */
  username: string | null;
}) {
  return (
    <div
      data-flush
      className="max-lg:flex max-lg:min-h-full max-lg:flex-col max-lg:bg-white lg:grid lg:h-full lg:min-h-0 lg:grid-cols-[13.75rem_minmax(0,1fr)] lg:bg-white xl:grid-cols-[16.875rem_minmax(0,1fr)]"
    >
      <SettingsList activeTab={activeTab} tabs={tabs} username={username} />
      {/* The auction rules name their scope instead. */}
      {activeTab === "auction-matching" ? null : (
        <PhoneBack
          label="설정"
          title={SETTINGS_TABS[activeTab].label}
          href={SETTINGS_ROUTE.root}
        />
      )}
      <div className="max-lg:flex max-lg:flex-1 max-lg:flex-col lg:flex lg:min-h-0 lg:min-w-0 lg:flex-col lg:overflow-y-auto">
        <SettingsTabContent activeTab={activeTab} username={username} />
      </div>
    </div>
  );
}

function SettingsTabContent({
  activeTab,
  username,
}: {
  activeTab: SettingsTab;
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
        <div className="flex flex-1 lg:min-h-[24rem] fit-screen:min-h-0">
          <WorkTypeSettingsSection />
        </div>
      );
    case "auction-matching":
      return (
        <div className="flex flex-1 lg:min-h-[32rem] fit-screen:min-h-0">
          <AuctionMatchingRulesSection />
        </div>
      );
  }
}
