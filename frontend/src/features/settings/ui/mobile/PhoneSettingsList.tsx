"use client";

import type { Route } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import {
  isAdminOnlySettingsTab,
  SETTINGS_ROUTE,
  SETTINGS_TABS,
  type SettingsTab,
} from "@/shared/config/routes";
import { cn } from "@/shared/lib/cn";
import { auctionRuleScopeKey } from "../../lib/auctionRulesDraft";
import { useAuctionRules } from "../../model/useAuctionMatchingRules";
import { TabState } from "../SettingsList";

/** The first screen of the settings below 1024px: each with what it is set to. */
export function PhoneSettingsList({
  tabs,
  username,
}: {
  tabs: SettingsTab[];
  username: string | null;
}) {
  const row = (tab: SettingsTab) => (
    <Row
      key={tab}
      href={SETTINGS_ROUTE.tab(tab)}
      label={SETTINGS_TABS[tab].label}
    >
      <TabState tab={tab} username={username} />
    </Row>
  );
  const farm = tabs.filter(isAdminOnlySettingsTab);
  return (
    <main data-flush className="bg-white">
      <Group title="내 기기와 계정">
        {tabs.filter((tab) => !isAdminOnlySettingsTab(tab)).map(row)}
      </Group>
      {farm.length > 0 ? (
        <Group title="농장">
          {farm.map((tab) =>
            tab === "auction-matching" ? (
              <AuctionRuleRows key={tab} />
            ) : (
              row(tab)
            ),
          )}
        </Group>
      ) : null}
    </main>
  );
}

/** The rules shared by every auction house, then those of each. */
function AuctionRuleRows() {
  const { data: rules } = useAuctionRules();
  const href = SETTINGS_ROUTE.tab("auction-matching");
  const houses = rules?.auctionHouses ?? [];
  return (
    <>
      <Row href={href} label={SETTINGS_TABS["auction-matching"].label}>
        {rules ? `버전 ${rules.version}` : null}
      </Row>
      <Row nested href={href} label="공통 규칙">
        전체 적용
      </Row>
      {houses.map((house) => {
        const key = auctionRuleScopeKey(house);
        return (
          <Row
            key={key}
            nested
            href={`${href}?scope=${key}`}
            label={house.name ?? ""}
          >
            {house.autoMatching ? "자동 매칭" : "미지원"}
          </Row>
        );
      })}
      <li className="px-3 py-3 text-meta break-keep text-muted-foreground">
        {rules && houses.length === 0 ? "등록된 경매장이 없습니다. " : null}
        경매장은 거래처 관리에서 &apos;경매장&apos; 유형으로 등록한
        거래처입니다.
      </li>
    </>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="flex h-12 items-center border-b border-border px-3 text-sm text-muted-foreground">
        {title}
      </h2>
      <ul>{children}</ul>
    </section>
  );
}

function Row({
  href,
  label,
  nested = false,
  children,
}: {
  href: string;
  label: string;
  nested?: boolean;
  /** What it is set to now. */
  children: ReactNode;
}) {
  return (
    <li className="border-b border-border-subtle">
      <Link
        className={cn(
          "flex min-h-13 items-center gap-2 py-1.5 pr-2.5 active:bg-panel",
          nested ? "pl-7" : "pl-3",
        )}
        href={href as Route}
      >
        <span className="min-w-0 flex-1 truncate text-base">{label}</span>
        <span className="shrink-0 text-sm text-muted-foreground">
          {children}
        </span>
        <ChevronRight
          aria-hidden="true"
          className="size-5 shrink-0 text-muted-foreground"
        />
      </Link>
    </li>
  );
}
