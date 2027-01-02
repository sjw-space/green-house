"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import { TabError } from "@/shared/ui/TabLayout";
import { varietyStatsFigures, type Figure } from "../../lib/figures";
import { reportNote } from "../../lib/salesPerformanceView";
import type { VarietyStats } from "../../model/types";
import { VarietyPriceTrend } from "../stats/VarietyPriceTrend";
import type { VarietyStatsView } from "../stats/VarietyStatsPage";
import {
  MobileVarietyAuctionHouses,
  MobileVarietyAuctionRounds,
} from "./MobileVarietyAuction";
import { MobileVarietyPartnerPrices } from "./MobileVarietyPartnerPrices";
import { MobileVarietyStatsConditions } from "./MobileVarietyStatsConditions";

/** 휴대폰의 판매 통계. 상자를 한 줄로 쌓는다. */
export function MobileVarietyStats({ screen }: { screen: VarietyStatsView }) {
  const { stats, data, loading, error, onChange, onClose } = screen;
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    // The list may have been scrolled down when the row was pressed.
    rootRef.current?.closest(".app-content")?.scrollTo({ top: 0 });
  }, []);

  return (
    <main ref={rootRef} className="flex flex-col gap-2">
      <MobileVarietyStatsConditions
        stats={stats}
        data={data}
        loading={loading}
        onChange={onChange}
        onClose={onClose}
      />
      <TabError message={error} />
      {data ? (
        <div
          aria-busy={loading || undefined}
          className={cn(
            "flex flex-col gap-2 transition-opacity",
            loading && "opacity-60",
          )}
        >
          <Summary data={data} />
          <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
            <StatsPanel
              title="단가 추세"
              note={`주별 평균 · ${reportNote("MONTH", data.auctionDateBasis)}`}
            >
              <VarietyPriceTrend
                weeks={data.weeks ?? []}
                from={data.range?.from ?? ""}
                to={data.range?.to ?? ""}
                compact
              />
            </StatsPanel>
            <StatsPanel title="판매처별 단가" note="높은 순">
              <MobileVarietyPartnerPrices
                partners={data.partners ?? []}
                average={data.price?.averageUnitPrice ?? null}
              />
            </StatsPanel>
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
            <StatsPanel
              title="몇 번째 경매에서 팔렸나"
              note="출하 품목 수와 평균 단가"
            >
              <MobileVarietyAuctionRounds auction={data.auction ?? {}} />
            </StatsPanel>
            <StatsPanel title="경매장별 유찰" note="기간에 출하한 경매 품목">
              <MobileVarietyAuctionHouses
                auction={data.auction ?? {}}
                from={data.range?.from}
              />
            </StatsPanel>
          </div>
        </div>
      ) : loading ? (
        <p className="py-10 text-center text-sm text-muted-foreground">
          판매 통계를 불러오는 중입니다.
        </p>
      ) : null}
    </main>
  );
}

function Summary({ data }: { data: VarietyStats }) {
  return (
    <section aria-label="요약" className="grid grid-cols-2 gap-2">
      {varietyStatsFigures(data).map((figure) => (
        <StatCard key={figure.label} figure={figure} />
      ))}
    </section>
  );
}

function StatCard({ figure }: { figure: Figure }) {
  // The small cards leave out 분, which every quantity in this app is counted in.
  const unit = figure.unit === "분" ? "" : figure.unit;
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-lg border border-border bg-white px-3 py-2 last:col-span-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <span className="text-xs font-semibold text-foreground-subtle">
          {figure.label}
        </span>
        {figure.badge ? (
          <span className="text-xs font-semibold text-warning">
            {figure.badge}
          </span>
        ) : null}
      </div>
      <strong className="text-xl leading-tight tabular-nums">
        {`${figure.value}${unit}`}
      </strong>
      <span className="flex flex-col text-xs text-muted-foreground tabular-nums">
        {figure.notes.map((note) => (
          <span key={note}>{note}</span>
        ))}
      </span>
    </div>
  );
}

function StatsPanel({
  title,
  note,
  children,
}: {
  title: string;
  note: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-white px-3 pt-2 pb-2.5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="text-sm font-bold whitespace-nowrap">{title}</h2>
        <span className="text-xs text-muted-foreground">{note}</span>
      </div>
      {children}
    </section>
  );
}
