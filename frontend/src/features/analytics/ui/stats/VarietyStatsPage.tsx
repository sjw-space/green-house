"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { getApiErrorMessage } from "@/shared/api/client";
import { cn } from "@/shared/lib/cn";
import { TabError } from "@/shared/ui/TabLayout";
import type { SalesPerformanceRouteState } from "../../lib/salesPerformanceRouteState";
import {
  formatNumber,
  formatWon,
  reportNote,
  SALES_TYPE_LABELS,
} from "../../lib/salesPerformanceView";
import type { VarietyStatsRouteState } from "../../lib/varietyStatsRouteState";
import { bySalesTypeNote, wholePercent } from "../../lib/varietyStatsView";
import { varietyStatsQueryOptions } from "../../model/salesPerformanceQueryOptions";
import type { VarietyStats } from "../../model/types";
import { VarietyAuctionHouses, VarietyAuctionRounds } from "./VarietyAuction";
import { VarietyPartnerPrices } from "./VarietyPartnerPrices";
import { VarietyPriceTrend } from "./VarietyPriceTrend";
import { VarietyStatsConditions } from "./VarietyStatsConditions";

/** 품종(또는 품종+규격) 하나의 판매 통계. PC와 휴대폰이 같은 화면을 쓰고 배치만 달라진다. */
export function VarietyStatsPage({
  list,
  stats,
  onChange,
  onClose,
}: {
  list: SalesPerformanceRouteState;
  stats: VarietyStatsRouteState;
  onChange: (stats: VarietyStatsRouteState) => void;
  onClose: () => void;
}) {
  const report = useQuery(varietyStatsQueryOptions(stats, list));
  const data = report.data;
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    // The list may have been scrolled down when the row was pressed.
    rootRef.current?.closest(".app-content")?.scrollTo({ top: 0 });
  }, []);

  return (
    <main ref={rootRef} className="flex flex-col gap-2 fit-screen:min-h-0">
      <VarietyStatsConditions
        stats={stats}
        data={data}
        loading={report.isFetching}
        onChange={onChange}
        onClose={onClose}
      />
      <TabError
        message={
          report.error
            ? getApiErrorMessage(
                report.error,
                "판매 통계를 불러오지 못했습니다.",
              )
            : null
        }
      />
      {data ? (
        <div
          aria-busy={report.isFetching || undefined}
          className={cn(
            "flex flex-col gap-2 transition-opacity fit-screen:min-h-0 fit-screen:flex-1",
            report.isFetching && "opacity-60",
          )}
        >
          <Summary data={data} />
          <div className="grid gap-2 max-lg:grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] fit-screen:min-h-0 fit-screen:flex-[1.5]">
            <StatsPanel
              title="단가 추세"
              note={`주별 평균 · ${reportNote("MONTH", data.auctionDateBasis)}`}
            >
              <VarietyPriceTrend
                weeks={data.weeks ?? []}
                from={data.range?.from ?? ""}
                to={data.range?.to ?? ""}
              />
            </StatsPanel>
            <StatsPanel title="판매처별 단가" note="높은 순">
              <VarietyPartnerPrices
                partners={data.partners ?? []}
                average={data.price?.averageUnitPrice ?? null}
              />
            </StatsPanel>
          </div>
          <div className="grid gap-2 max-lg:grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] fit-screen:min-h-0 fit-screen:flex-1">
            <StatsPanel
              title="몇 번째 경매에서 팔렸나"
              note="출하 품목 수와 평균 단가"
            >
              <VarietyAuctionRounds auction={data.auction ?? {}} />
            </StatsPanel>
            <StatsPanel title="경매장별 유찰" note="기간에 출하한 경매 품목">
              <VarietyAuctionHouses
                auction={data.auction ?? {}}
                from={data.range?.from}
              />
            </StatsPanel>
          </div>
        </div>
      ) : report.isFetching ? (
        <p className="py-10 text-center text-sm text-muted-foreground">
          판매 통계를 불러오는 중입니다.
        </p>
      ) : null}
    </main>
  );
}

function Summary({ data }: { data: VarietyStats }) {
  const price = data.price ?? {};
  const auction = data.auction?.total ?? {};
  const results = auction.resultLotCount ?? 0;
  const waiting = (auction.lotCount ?? 0) - results;
  const soldOut = auction.soldOutLotCount ?? 0;
  const firstRound = auction.firstRoundSoldOutLotCount ?? 0;
  const partial = auction.partiallySoldRoundCount ?? 0;
  const unconfirmed = auction.unconfirmedFailureRoundCount ?? 0;
  const won = (value: number | null | undefined) =>
    value == null ? null : formatNumber(value);
  const sold = (value: number | undefined) =>
    value ? formatNumber(value) : null;
  const noLots = "경매 결과가 없습니다";

  return (
    <section
      aria-label="요약"
      className="grid grid-cols-2 gap-2 lg:grid-cols-5"
    >
      <StatCard
        label="평균 단가"
        badge={
          data.auctionAmount === "NET_OF_COMMISSION"
            ? "경매 수수료 차감 추정"
            : undefined
        }
        value={formatWon(price.averageUnitPrice)}
        notes={[
          bySalesTypeNote(SALES_TYPE_LABELS, {
            DIRECT: won(price.directAverageUnitPrice),
            AUCTION: won(price.auctionAverageUnitPrice),
          }),
        ]}
      />
      <StatCard
        label="판매 수량"
        value={formatNumber(price.quantity ?? 0)}
        notes={[
          bySalesTypeNote(SALES_TYPE_LABELS, {
            DIRECT: sold(price.directQuantity),
            AUCTION: sold(price.auctionQuantity),
          }),
        ]}
      />
      <StatCard
        label="1번째 경매에서 다 팔림"
        value={wholePercent(firstRound, results)}
        notes={
          results
            ? [
                `출하 품목 ${formatNumber(results)}개 중 ${formatNumber(firstRound)}개`,
                waiting > 0
                  ? `결과가 아직 없는 ${formatNumber(waiting)}개 제외`
                  : "",
              ]
            : [noLots]
        }
      />
      <StatCard
        label="다 팔리기까지"
        value={
          auction.averageDaysToSellOut == null
            ? "-"
            : `${auction.averageDaysToSellOut}일`
        }
        notes={
          soldOut
            ? [
                "출하일부터 마지막 낙찰일까지 평균",
                `다 팔린 ${formatNumber(soldOut)}개 기준`,
              ]
            : [results ? "다 팔린 품목이 없습니다" : noLots]
        }
      />
      <StatCard
        className="max-lg:col-span-2"
        label="유찰"
        value={results ? `${formatNumber(auction.failedRoundCount)}번` : "-"}
        notes={[
          results
            ? `출하 품목 ${formatNumber(results)}개 중 ${formatNumber(auction.failedLotCount)}개에서`
            : noLots,
          [
            partial ? `일부만 팔림 ${formatNumber(partial)}번` : "",
            unconfirmed ? `확인 전 추정 ${formatNumber(unconfirmed)}번` : "",
          ]
            .filter(Boolean)
            .join(" · "),
        ]}
      />
    </section>
  );
}

function StatCard({
  label,
  badge,
  value,
  notes,
  className,
}: {
  label: string;
  badge?: string;
  value: string;
  notes: string[];
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-1 rounded-lg border border-border bg-white px-3 py-2",
        className,
      )}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <span className="text-xs font-semibold text-foreground-subtle">
          {label}
        </span>
        {badge ? (
          <span className="text-xs font-semibold text-warning">{badge}</span>
        ) : null}
      </div>
      <strong className="text-xl leading-tight tabular-nums">{value}</strong>
      <span className="flex flex-col text-xs text-muted-foreground tabular-nums">
        {notes.filter(Boolean).map((note) => (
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
      className="flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-white px-3 pt-2 pb-2.5 fit-screen:min-h-0"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="text-sm font-bold whitespace-nowrap">{title}</h2>
        <span className="text-xs text-muted-foreground">{note}</span>
      </div>
      {children}
    </section>
  );
}
