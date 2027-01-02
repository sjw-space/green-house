import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import { TabError } from "@/shared/ui/TabLayout";
import { varietyStatsFigures } from "../../lib/figures";
import {
  formatNumber,
  reportNote,
  SALES_TYPE_COLORS,
  SALES_TYPE_LABELS,
} from "../../lib/salesPerformanceView";
import type { VarietyStats } from "../../model/types";
import { ColorDot } from "../ColorDot";
import { Figures } from "../Figures";
import { VarietyAuctionHouses, VarietyAuctionRounds } from "./VarietyAuction";
import { VarietyPartnerPrices } from "./VarietyPartnerPrices";
import { PriceTrendLegend, VarietyPriceTrend } from "./VarietyPriceTrend";
import { VarietyStatsHeader } from "./VarietyStatsHeader";
import type { VarietyStatsView } from "./VarietyStatsPage";

/** 넓은 화면의 판매 통계. 한 화면에 다 들어가지 않으면 화면 전체를 스크롤한다. */
export function VarietyStatsScreen({ screen }: { screen: VarietyStatsView }) {
  const { data, loading } = screen;
  return (
    <main
      data-flush
      className="table-scroll flex h-full min-h-0 flex-col overflow-y-auto bg-white"
    >
      <VarietyStatsHeader screen={screen} />
      <TabError message={screen.error} />
      {data ? (
        <div
          aria-busy={loading || undefined}
          className={cn(
            "flex flex-1 flex-col transition-opacity",
            loading && "opacity-60",
          )}
        >
          <Figures figures={varietyStatsFigures(data)} label="요약" />
          <Panels data={data} />
        </div>
      ) : loading ? (
        <p className="py-10 text-center text-sm text-muted-foreground">
          판매 통계를 불러오는 중입니다.
        </p>
      ) : null}
    </main>
  );
}

function Panels({ data }: { data: VarietyStats }) {
  const weeks = data.weeks ?? [];
  const auction = data.auction ?? {};
  return (
    <>
      <div className="grid min-h-92 grow-6 basis-0 grid-cols-[minmax(0,54fr)_minmax(0,46fr)] grid-rows-[minmax(0,1fr)] border-t border-border-strong xl:grid-cols-[minmax(0,58fr)_minmax(0,42fr)]">
        <Panel
          title="단가 추세"
          note={`주별 평균 · ${reportNote("MONTH", data.auctionDateBasis).replace("날짜: ", "")}`}
          legend={weeks.length ? <PriceTrendLegend weeks={weeks} /> : null}
        >
          <VarietyPriceTrend
            weeks={weeks}
            from={data.range?.from ?? ""}
            to={data.range?.to ?? ""}
          />
        </Panel>
        <Panel
          title="판매처별 단가"
          note="높은 순"
          legend={(["DIRECT", "AUCTION"] as const).map((type) => (
            <span key={type} className="whitespace-nowrap">
              <ColorDot color={SALES_TYPE_COLORS[type]} />
              {SALES_TYPE_LABELS[type]}
            </span>
          ))}
        >
          <VarietyPartnerPrices
            partners={data.partners ?? []}
            average={data.price?.averageUnitPrice ?? null}
          />
        </Panel>
      </div>
      <div className="grid shrink-0 grow grid-cols-[minmax(0,33fr)_minmax(0,67fr)] border-t border-border-strong xl:grid-cols-[minmax(0,38fr)_minmax(0,62fr)]">
        <Panel
          title="몇 번째 경매에서 팔렸나"
          note={`출하 품목 ${formatNumber(auction.total?.lotCount ?? 0)}개`}
        >
          <VarietyAuctionRounds auction={auction} />
        </Panel>
        <Panel title="경매장별 유찰" note="기간에 출하한 경매 품목">
          <VarietyAuctionHouses auction={auction} from={data.range?.from} />
        </Panel>
      </div>
    </>
  );
}

function Panel({
  title,
  note,
  legend,
  children,
}: {
  title: string;
  note: string;
  legend?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="flex min-h-0 min-w-0 flex-col border-l border-border px-5 pb-2 first:border-l-0"
    >
      <div className="flex min-h-11.25 shrink-0 flex-wrap items-center gap-x-2 py-1">
        <h2 className="text-sm font-semibold whitespace-nowrap">{title}</h2>
        <p className="text-meta break-keep text-muted-foreground">{note}</p>
        {legend ? (
          <div className="ml-auto flex flex-wrap items-center gap-x-3 text-meta text-foreground-subtle">
            {legend}
          </div>
        ) : null}
      </div>
      {children}
    </section>
  );
}
