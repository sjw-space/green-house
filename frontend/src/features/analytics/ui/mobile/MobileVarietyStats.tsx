"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/shared/lib/cn";
import { PhoneSection } from "@/shared/ui/PhoneSection";
import { PhoneBack } from "@/shared/ui/PhoneTopBar";
import { TabError } from "@/shared/ui/TabLayout";
import { varietyStatsFigures } from "../../lib/figures";
import { formatNumber, reportNote } from "../../lib/salesPerformanceView";
import type { VarietyStats } from "../../model/types";
import {
  PriceTrendLegend,
  VarietyPriceTrend,
} from "../stats/VarietyPriceTrend";
import type { VarietyStatsView } from "../stats/VarietyStatsPage";
import {
  MobileVarietyAuctionHouses,
  MobileVarietyAuctionRounds,
} from "./MobileVarietyAuction";
import { MobileVarietyPartnerPrices } from "./MobileVarietyPartnerPrices";
import { MobileVarietyStatsConditions } from "./MobileVarietyStatsConditions";
import { PhoneFigures } from "./PhoneFigures";

/** 휴대폰의 판매 통계. 부분을 한 줄로 쌓는다. */
export function MobileVarietyStats({ screen }: { screen: VarietyStatsView }) {
  const { stats, data, loading, error, onChange, onClose } = screen;
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    // The list may have been scrolled down when the row was pressed.
    rootRef.current?.closest(".app-content")?.scrollTo({ top: 0 });
  }, []);

  return (
    <main ref={rootRef} data-flush className="bg-white">
      <PhoneBack
        label="판매 실적"
        title={data?.varietyName ?? "판매 통계"}
        note={data?.genus}
        onBack={onClose}
      />
      <MobileVarietyStatsConditions
        stats={stats}
        data={data}
        onChange={onChange}
      />
      <TabError message={error} />
      {data ? (
        <div
          aria-busy={loading || undefined}
          className={cn(
            "@container transition-opacity",
            loading && "opacity-60",
          )}
        >
          <Report data={data} />
        </div>
      ) : loading ? (
        <p className="py-10 text-center text-[0.9375rem] text-muted-foreground">
          판매 통계를 불러오는 중입니다.
        </p>
      ) : null}
    </main>
  );
}

function Report({ data }: { data: VarietyStats }) {
  const weeks = data.weeks ?? [];
  const auction = data.auction ?? {};
  const figures = varietyStatsFigures(data);
  // The odd one out takes a line instead of half of one.
  const last = figures[figures.length - 1];
  return (
    <>
      <PhoneFigures label="요약" figures={figures.slice(0, -1)} />
      <div className="flex min-h-11 items-center gap-2 border-t border-border-strong px-3 py-1.5">
        <span className="shrink-0 text-base">{last.label}</span>
        <span className="min-w-0 flex-1 text-sm break-keep text-muted-foreground">
          {last.notes.join(" · ")}
        </span>
        <strong className="shrink-0 text-base font-semibold tabular-nums">
          {last.value}
          {last.unit}
        </strong>
      </div>
      <PhoneSection
        label="단가 추세"
        title="단가 추세"
        note="주별 평균"
        className="border-t"
        action={
          <span className="flex items-center gap-2.5 text-meta text-foreground-subtle">
            <PriceTrendLegend weeks={weeks} />
          </span>
        }
      >
        <div className="px-3 pt-1 pb-2.5">
          <VarietyPriceTrend
            weeks={weeks}
            from={data.range?.from ?? ""}
            to={data.range?.to ?? ""}
            compact
          />
          <p className="text-meta text-muted-foreground">
            {reportNote("MONTH", data.auctionDateBasis)}
          </p>
        </div>
      </PhoneSection>
      <PhoneSection label="판매처별 단가" title="판매처별 단가" note="높은 순">
        <MobileVarietyPartnerPrices
          partners={data.partners ?? []}
          average={data.price?.averageUnitPrice ?? null}
        />
      </PhoneSection>
      <PhoneSection
        label="몇 번째 경매에서 팔렸나"
        title="몇 번째 경매에서 팔렸나"
        note={`출하 품목 ${formatNumber(auction.total?.lotCount ?? 0)}개`}
      >
        <MobileVarietyAuctionRounds auction={auction} />
      </PhoneSection>
      <PhoneSection
        label="경매장별 유찰"
        title="경매장별 유찰"
        note="기간에 출하한 경매 품목"
      >
        <MobileVarietyAuctionHouses auction={auction} from={data.range?.from} />
      </PhoneSection>
    </>
  );
}
