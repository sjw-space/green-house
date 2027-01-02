"use client";

import { useState, type FormEvent } from "react";
import { cn } from "@/shared/lib/cn";
import { folderTabClass } from "@/shared/ui/FilterTabs";
import { FilterSelect } from "@/shared/ui/FilterControls";
import { AppliedFilterBadges } from "@/shared/ui/ListFilterToolbar";
import { PhoneSwitch } from "@/shared/ui/PhoneSwitch";
import { Button } from "@/shared/ui/primitives/button";
import { Dialog, DialogDescription } from "@/shared/ui/primitives/dialog";
import { NativeSelect } from "@/shared/ui/primitives/native-select";
import { SheetActions, SheetContent } from "@/shared/ui/primitives/sheet";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { TabError } from "@/shared/ui/TabLayout";
import { salesPerformanceFigures } from "../../lib/figures";
import { filterBadges } from "../../lib/salesPerformanceFilters";
import {
  DEFAULT_SALES_PERFORMANCE_STATE,
  EMPTY_SALES_PERFORMANCE_FILTERS,
  periodPresetRange,
  SALES_PERFORMANCE_GROUP_BYS,
  SALES_TYPES,
  type AuctionDateBasis,
  type PeriodPreset,
  type SalesPerformanceRouteState,
  type SalesType,
} from "../../lib/salesPerformanceRouteState";
import {
  CHART_METRIC_LABELS,
  formatNumber,
  formatRate,
  GROUP_BY_LABELS,
  reportNote,
  SALES_TYPE_LABELS,
  type ChartMetric,
} from "../../lib/salesPerformanceView";
import type {
  SalesPerformance,
  SalesPerformanceFilterOptions,
} from "../../model/types";
import type { SalesPerformanceScreen } from "../useSalesPerformanceScreen";
import { MobileSalesChart } from "./MobileSalesChart";
import { MobileSalesTable } from "./MobileSalesTable";
import { PhoneFigures } from "./PhoneFigures";
import { PhonePeriodButton } from "./PhonePeriodButton";

const PERIOD_PRESETS: { value: PeriodPreset; label: string }[] = [
  { value: "THIS_MONTH", label: "이번 달" },
  { value: "THIS_YEAR", label: "올해" },
  { value: "LAST_12_MONTHS", label: "최근 12개월" },
];
const METRICS: ChartMetric[] = ["AMOUNT", "QUANTITY", "AVERAGE_UNIT_PRICE"];

/**
 * Phone version of 판매 실적: quick periods and a condition sheet on top, the totals, then
 * the figures per grouping in a table that fits the width, with a chart above the months.
 */
export function MobileSalesPerformance({
  screen,
}: {
  screen: SalesPerformanceScreen;
}) {
  const { state, data, navigate } = screen;
  const [conditionsOpen, setConditionsOpen] = useState(false);
  const appliedFrom = data?.range?.from ?? state.from;
  const appliedTo = data?.range?.to ?? state.to;
  const badges = filterBadges(state, screen.filterOptions, (keys) =>
    navigate({
      ...state,
      ...Object.fromEntries(keys.map((key) => [key, ""])),
    }),
  );
  if (state.auctionAmount === "NET_OF_COMMISSION")
    badges.push({
      key: "auctionAmount",
      label: "경매 수수료 차감",
      onRemove: () => navigate({ ...state, auctionAmount: "GROSS" }),
    });

  return (
    <main data-flush className="bg-white">
      <section
        aria-label="조회 조건"
        className="flex flex-col gap-2 px-3 pt-2.5 pb-2.5"
      >
        <SegmentedControl
          fill
          label="빠른 기간"
          // None is pressed while the period is another one.
          value={screen.activePreset ?? ("" as PeriodPreset)}
          options={PERIOD_PRESETS}
          disabled={screen.loading}
          onChange={screen.selectPreset}
        />
        <PhonePeriodButton
          from={appliedFrom}
          to={appliedTo}
          note={
            state.salesType === "DIRECT"
              ? null
              : state.auctionDateBasis === "AUCTION"
                ? "낙찰일 기준"
                : "출하일 기준"
          }
          onClick={() => setConditionsOpen(true)}
        />
        <AppliedFilterBadges
          badges={badges}
          onReset={() =>
            navigate({
              ...state,
              ...EMPTY_SALES_PERFORMANCE_FILTERS,
              auctionAmount: "GROSS",
            })
          }
        />
      </section>
      <TabError message={screen.error} />
      {data ? (
        <>
          <PhoneFigures
            label="합계"
            figures={salesPerformanceFigures(
              data.total ?? {},
              data.auctionAmount === "NET_OF_COMMISSION",
            )}
          />
          <Report screen={screen} data={data} />
        </>
      ) : null}
      <Dialog open={conditionsOpen} onOpenChange={setConditionsOpen}>
        <SheetContent title="조회 조건">
          <ConditionsForm
            state={state}
            appliedFrom={appliedFrom}
            appliedTo={appliedTo}
            businessDate={screen.businessDate}
            commissionRate={data?.auctionCommissionRate}
            filterOptions={screen.filterOptions}
            onApply={(next) => {
              navigate(next);
              setConditionsOpen(false);
            }}
          />
        </SheetContent>
      </Dialog>
    </main>
  );
}

/** Mounted with the sheet, so each opening starts from the applied conditions. */
function ConditionsForm({
  state,
  appliedFrom,
  appliedTo,
  businessDate,
  commissionRate,
  filterOptions,
  onApply,
}: {
  state: SalesPerformanceRouteState;
  appliedFrom: string;
  appliedTo: string;
  businessDate: string;
  commissionRate?: number;
  filterOptions?: SalesPerformanceFilterOptions;
  onApply: (state: SalesPerformanceRouteState) => void;
}) {
  const [form, setForm] = useState<SalesPerformanceRouteState>({
    ...state,
    from: appliedFrom,
    to: appliedTo,
  });
  const invalidPeriod = Boolean(form.from && form.to && form.from > form.to);
  const auctionDisabled = form.salesType === "DIRECT";
  const update = (patch: Partial<SalesPerformanceRouteState>) =>
    setForm((current) => ({ ...current, ...patch }));

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!form.from || !form.to || invalidPeriod) return;
    onApply(form);
  }

  function reset() {
    setForm({
      ...form,
      ...EMPTY_SALES_PERFORMANCE_FILTERS,
      ...periodPresetRange("THIS_YEAR", businessDate),
      auctionDateBasis: DEFAULT_SALES_PERFORMANCE_STATE.auctionDateBasis,
      auctionAmount: DEFAULT_SALES_PERFORMANCE_STATE.auctionAmount,
    });
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={submit}>
      <DialogDescription className="sr-only">
        기간과 필터, 경매 기준을 고른 뒤 조회합니다.
      </DialogDescription>
      <fieldset>
        <legend className="mb-1 text-sm text-foreground-subtle">기간</legend>
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5">
          <input
            aria-label="시작일"
            aria-invalid={invalidPeriod || undefined}
            className={dateInput(invalidPeriod)}
            max={form.to || undefined}
            type="date"
            value={form.from}
            onChange={(event) => update({ from: event.target.value })}
          />
          <span aria-hidden="true" className="text-muted-foreground">
            ~
          </span>
          <input
            aria-label="종료일"
            aria-invalid={invalidPeriod || undefined}
            className={dateInput(invalidPeriod)}
            min={form.from || undefined}
            type="date"
            value={form.to}
            onChange={(event) => update({ to: event.target.value })}
          />
        </div>
        {invalidPeriod ? (
          <p className="mt-1 text-sm text-destructive">
            시작일이 종료일보다 늦습니다.
          </p>
        ) : null}
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <FilterSelect
          label="판매 유형"
          layout="row"
          value={form.salesType}
          onChange={(value) => update({ salesType: value as SalesType | "" })}
        >
          <option value="">전체</option>
          {SALES_TYPES.map((type) => (
            <option key={type} value={type}>
              {SALES_TYPE_LABELS[type]}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect
          label="거래처"
          layout="row"
          value={form.partnerId}
          onChange={(partnerId) => update({ partnerId })}
        >
          <option value="">전체</option>
          {filterOptions?.partners.map((partner) => (
            <option key={partner.id} value={partner.id}>
              {partner.name}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect
          label="속"
          layout="row"
          value={form.genus}
          onChange={(genus) => update({ genus })}
        >
          <option value="">전체</option>
          {filterOptions?.genera.map((genus) => (
            <option key={genus} value={genus}>
              {genus}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect
          label="품종"
          layout="row"
          value={form.varietyId}
          onChange={(varietyId) => update({ varietyId })}
        >
          <option value="">전체</option>
          {filterOptions?.varieties
            .filter((variety) => !form.genus || variety.genus === form.genus)
            .map((variety) => (
              <option key={variety.id} value={variety.id}>
                {variety.name}
              </option>
            ))}
        </FilterSelect>
      </div>
      <fieldset
        disabled={auctionDisabled}
        className={cn("flex flex-col gap-3", auctionDisabled && "opacity-50")}
      >
        <legend className="mb-1 text-sm text-foreground-subtle">
          경매 날짜 기준
        </legend>
        <SegmentedControl<AuctionDateBasis>
          fill
          label="경매 날짜 기준"
          value={form.auctionDateBasis}
          options={[
            { value: "SHIPMENT", label: "출하일" },
            { value: "AUCTION", label: "낙찰일" },
          ]}
          disabled={auctionDisabled}
          onChange={(auctionDateBasis) => update({ auctionDateBasis })}
        />
        <PhoneSwitch
          checked={form.auctionAmount === "NET_OF_COMMISSION"}
          disabled={auctionDisabled}
          label={`수수료 ${formatRate(commissionRate)} 차감`}
          note="추정값 · 낙찰금에서 통상 수수료율을 뺀 금액"
          onChange={(checked) =>
            update({ auctionAmount: checked ? "NET_OF_COMMISSION" : "GROSS" })
          }
        />
      </fieldset>
      <SheetActions className="grid grid-cols-[1fr_2fr] gap-2">
        <Button
          type="button"
          variant="outline"
          className="h-12 text-base"
          onClick={reset}
        >
          초기화
        </Button>
        <Button
          type="submit"
          className="h-12 text-base"
          disabled={!form.from || !form.to || invalidPeriod}
        >
          조회
        </Button>
      </SheetActions>
    </form>
  );
}

const SORT_LABELS: Record<ChartMetric, string> = {
  AMOUNT: "매출 높은 순",
  QUANTITY: "수량 많은 순",
  AVERAGE_UNIT_PRICE: "평균 높은 순",
};

function Report({
  screen,
  data,
}: {
  screen: SalesPerformanceScreen;
  data: SalesPerformance;
}) {
  const { state, chartMetric } = screen;
  // Until the response follows a new grouping, draw it with the grouping it was made for.
  const groupBy = data.groupBy ?? state.groupBy;
  const rows = data.rows ?? [];
  const monthly = groupBy === "MONTH";

  return (
    <section aria-label="판매 실적" aria-busy={screen.loading || undefined}>
      <div className="overflow-x-auto pt-2">
        {/* Inside what scrolls, so that the picked tab covers the line. */}
        <div
          role="tablist"
          aria-label="묶는 기준"
          data-folder-tabs
          className="flex w-max min-w-full gap-1 border-b border-input px-3"
        >
          {SALES_PERFORMANCE_GROUP_BYS.map((value) => {
            const selected = value === state.groupBy;
            return (
              <button
                key={value}
                role="tab"
                type="button"
                aria-selected={selected}
                className={folderTabClass(selected)}
                onClick={() => {
                  if (!selected) screen.navigate({ ...state, groupBy: value });
                }}
              >
                {GROUP_BY_LABELS[value]}
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex min-h-12 items-center gap-2 px-3 py-1">
        <h2 className="truncate text-base font-semibold">
          {monthly
            ? `월별 ${CHART_METRIC_LABELS[chartMetric]}`
            : GROUP_BY_LABELS[groupBy]}
        </h2>
        {monthly ? null : (
          <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
            {formatNumber(rows.length)}개
          </span>
        )}
        <NativeSelect
          aria-label={monthly ? "차트 값" : "정렬"}
          className="ml-auto h-10 w-auto shrink-0"
          value={chartMetric}
          onChange={(event) =>
            screen.setChartMetric(event.target.value as ChartMetric)
          }
        >
          {METRICS.map((metric) => (
            <option key={metric} value={metric}>
              {(monthly ? CHART_METRIC_LABELS : SORT_LABELS)[metric]}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className={cn("transition-opacity", screen.loading && "opacity-60")}>
        {rows.length === 0 ? (
          <p className="px-3 py-10 text-center text-[0.9375rem] text-muted-foreground">
            조건에 맞는 판매 실적이 없습니다.
          </p>
        ) : (
          <>
            {monthly ? (
              <MobileSalesChart data={data} metric={chartMetric} />
            ) : null}
            <MobileSalesTable
              data={data}
              groupBy={groupBy}
              metric={chartMetric}
              returnedStatsKey={screen.returnedStatsKey}
              onOpenStats={screen.openStats}
            />
          </>
        )}
        <p className="px-3 py-3 text-meta break-keep text-muted-foreground">
          {groupBy === "VARIETY_SPEC"
            ? "같은 글자 등급도 품종마다 뜻이 다릅니다. "
            : null}
          {/* The basis alone: how to open the statistics differs from the wide table. */}
          {reportNote("MONTH", data.auctionDateBasis)}
        </p>
        {data.truncated ? (
          <p className="px-3 pb-3 text-sm text-warning">
            행이 많아 앞의 {rows.length}개만 표시합니다. 합계는 전체 기준입니다.
          </p>
        ) : null}
      </div>
    </section>
  );
}

function dateInput(invalid: boolean) {
  return cn(
    "h-11 w-full min-w-0 rounded-sm border bg-white px-2 text-base tabular-nums",
    invalid ? "border-destructive" : "border-input",
  );
}
