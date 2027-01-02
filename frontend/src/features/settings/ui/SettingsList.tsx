"use client";

import type { Route } from "next";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { MouseEvent, ReactNode } from "react";
import { useCurrentUser } from "@/features/auth";
import { PushStatus } from "@/features/notifications";
import {
  isAdminOnlySettingsTab,
  SETTINGS_ROUTE,
  SETTINGS_TABS,
  type SettingsTab,
} from "@/shared/config/routes";
import { cn } from "@/shared/lib/cn";
import { useMobileLayout } from "@/shared/lib/useMobileLayout";
import { useUrlSearchParamsWriter } from "@/shared/lib/useUrlSearchParamsWriter";
import {
  auctionRuleScopeKey,
  COMMON_SCOPE,
  resolveAuctionRuleScope,
} from "../lib/auctionRulesDraft";
import { formatFontScale } from "../lib/fontScale";
import { useAuctionRules } from "../model/useAuctionMatchingRules";
import { useFontScaleSetting } from "../model/useFontScaleSetting";
import { useSettingWorkTypes } from "../model/useWorkTypeSettings";

type SettingsListProps = {
  activeTab: SettingsTab;
  tabs: SettingsTab[];
  username: string | null;
};

/** Every setting with what it is set to. Phones have it as a screen of its own (`PhoneSettingsList`). */
export function SettingsList(props: SettingsListProps) {
  return useMobileLayout() === false ? <WideSettingsList {...props} /> : null;
}

function WideSettingsList({ activeTab, tabs, username }: SettingsListProps) {
  const own = tabs.filter((tab) => !isAdminOnlySettingsTab(tab));
  const farm = tabs.filter(isAdminOnlySettingsTab);
  return (
    <nav
      aria-label="설정"
      className="flex min-h-0 flex-col overflow-y-auto border-r border-border"
    >
      <h2 className="flex min-h-12 items-center px-4 text-[0.9375rem] font-semibold">
        설정
      </h2>
      <Group title="내 기기와 계정" first>
        {own.map((tab) => (
          <SettingLink key={tab} tab={tab} active={tab === activeTab}>
            <TabState tab={tab} username={username} />
          </SettingLink>
        ))}
      </Group>
      {farm.length > 0 ? (
        <Group title="농장">
          {farm.map((tab) =>
            tab === "auction-matching" ? (
              <AuctionRuleLinks key={tab} open={tab === activeTab} />
            ) : (
              <SettingLink key={tab} tab={tab} active={tab === activeTab}>
                <TabState tab={tab} username={username} />
              </SettingLink>
            ),
          )}
        </Group>
      ) : null}
    </nav>
  );
}

/** What a setting is set to now. */
export function TabState({
  tab,
  username,
}: {
  tab: SettingsTab;
  username: string | null;
}) {
  switch (tab) {
    case "font":
      return <FontScaleState />;
    case "profile":
      return <ProfileState />;
    case "notifications":
      return <PushStatus username={username} />;
    case "work-types":
      return <WorkTypeState />;
    case "auction-matching":
      return null;
  }
}

function FontScaleState() {
  return <>{formatFontScale(useFontScaleSetting().fontScale)}</>;
}

function ProfileState() {
  return <>{useCurrentUser().data?.displayName}</>;
}

function WorkTypeState() {
  const { data } = useSettingWorkTypes();
  return data ? (
    <>{data.filter((workType) => workType.active).length}개 사용</>
  ) : null;
}

/** The rules shared by every auction house, then those of each. */
function AuctionRuleLinks({ open }: { open: boolean }) {
  const { data: rules } = useAuctionRules();
  const writeSearchParams = useUrlSearchParamsWriter();
  const houses = rules?.auctionHouses ?? [];
  const scope = resolveAuctionRuleScope(useSearchParams().get("scope"), houses);

  // Changes not saved yet belong to all scopes, so moving between them stays on the page.
  function stay(event: MouseEvent, value: string) {
    if (!open || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    writeSearchParams((params) => {
      if (value === COMMON_SCOPE) params.delete("scope");
      else params.set("scope", value);
    });
  }

  return (
    <>
      <SettingLink
        tab="auction-matching"
        onClick={(event) => stay(event, COMMON_SCOPE)}
      >
        {rules ? `버전 ${rules.version}` : null}
      </SettingLink>
      <SettingLink
        nested
        tab="auction-matching"
        label="공통 규칙"
        active={open && scope.kind === "common"}
        onClick={(event) => stay(event, COMMON_SCOPE)}
      >
        전체 적용
      </SettingLink>
      {houses.map((house) => {
        const key = auctionRuleScopeKey(house);
        return (
          <SettingLink
            key={key}
            nested
            tab="auction-matching"
            search={`?scope=${key}`}
            label={house.name ?? ""}
            active={open && scope.kind === "house" && scope.house === house}
            onClick={(event) => stay(event, key)}
          >
            {house.autoMatching ? "자동 매칭" : "미지원"}
          </SettingLink>
        );
      })}
      {open ? (
        <p className="px-4 pt-3 pb-4 text-meta break-keep text-muted-foreground">
          {rules && houses.length === 0 ? "등록된 경매장이 없습니다. " : null}
          경매장은 거래처 관리에서 &apos;경매장&apos; 유형으로 등록한
          거래처입니다.
        </p>
      ) : null}
    </>
  );
}

function Group({
  children,
  first = false,
  title,
}: {
  children: ReactNode;
  first?: boolean;
  title: string;
}) {
  return (
    <section aria-label={title}>
      <h3
        className={cn(
          "border-b border-border-subtle px-4 pb-1 text-meta text-muted-foreground",
          !first && "pt-3.5",
        )}
      >
        {title}
      </h3>
      {children}
    </section>
  );
}

function SettingLink({
  active = false,
  children,
  label,
  nested = false,
  onClick,
  search = "",
  tab,
}: {
  active?: boolean;
  /** What it is set to now. */
  children: ReactNode;
  label?: string;
  nested?: boolean;
  onClick?: (event: MouseEvent) => void;
  search?: string;
  tab: SettingsTab;
}) {
  const name = label ?? SETTINGS_TABS[tab].label;
  return (
    <Link
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center justify-between gap-2 border-b border-border-subtle pr-4 text-sm whitespace-nowrap focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
        nested ? "min-h-9 pl-8" : "min-h-10 pl-4",
        active ? "bg-accent font-semibold" : "hover:bg-panel",
      )}
      href={`${SETTINGS_ROUTE.tab(tab)}${search}` as Route}
      onClick={onClick}
    >
      <span className="min-w-0 truncate" title={name}>
        {name}
      </span>
      <span className="shrink-0 text-meta font-normal text-muted-foreground">
        {children}
      </span>
    </Link>
  );
}
