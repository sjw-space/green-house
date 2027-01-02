"use client";

import { useState } from "react";
import { cn } from "@/shared/lib/cn";
import { FilterCheck, FilterSelect } from "@/shared/ui/FilterControls";
import { ListFilterToolbar } from "@/shared/ui/ListFilterToolbar";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import {
  EMPTY_SALES_PERFORMANCE_FILTERS,
  SALES_TYPES,
  type AuctionDateBasis,
  type PeriodPreset,
  type SalesPerformanceFilters,
  type SalesPerformanceRouteState,
  type SalesType,
} from "../lib/salesPerformanceRouteState";
import { filterBadges } from "../lib/salesPerformanceFilters";
import { formatRate, SALES_TYPE_LABELS } from "../lib/salesPerformanceView";
import type { SalesPerformanceFilterOptions } from "../model/types";
import { PeriodForm } from "./PeriodForm";

const PERIOD_PRESETS: { value: PeriodPreset; label: string }[] = [
  { value: "THIS_MONTH", label: "이번 달" },
  { value: "THIS_YEAR", label: "올해" },
  { value: "LAST_12_MONTHS", label: "최근 12개월" },
];

/** 조건 막대. 입력 중인 필터는 지역 상태이고 적용하면 URL로 넘긴다. URL이 바뀌면 key로 다시 만든다. */
export function SalesPerformanceConditions({
  state,
  preset,
  appliedFrom,
  appliedTo,
  commissionRate,
  filterOptions,
  loading,
  onChange,
  onPresetChange,
}: {
  state: SalesPerformanceRouteState;
  preset: PeriodPreset | null;
  appliedFrom: string;
  appliedTo: string;
  commissionRate?: number;
  filterOptions?: SalesPerformanceFilterOptions;
  loading: boolean;
  onChange: (state: SalesPerformanceRouteState) => void;
  onPresetChange: (preset: PeriodPreset) => void;
}) {
  const [filters, setFilters] = useState<SalesPerformanceFilters>(
    pickFilters(state),
  );
  const auctionDisabled = state.salesType === "DIRECT";
  const rate = formatRate(commissionRate);
  const netOfCommission = state.auctionAmount === "NET_OF_COMMISSION";

  function applyFilters(next: SalesPerformanceFilters) {
    onChange({ ...state, ...next });
  }

  const badges = filterBadges(state, filterOptions, (keys) =>
    applyFilters({
      ...pickFilters(state),
      ...Object.fromEntries(keys.map((key) => [key, ""])),
    }),
  );

  const controls = (
    <div className="flex flex-wrap items-center gap-2">
      <PeriodForm
        key={`${appliedFrom}~${appliedTo}`}
        appliedFrom={appliedFrom}
        appliedTo={appliedTo}
        loading={loading}
        onApply={(from, to) => onChange({ ...state, from, to })}
      />
      <SegmentedControl
        label="빠른 기간"
        value={preset ?? ("" as PeriodPreset)}
        options={PERIOD_PRESETS}
        disabled={loading}
        onChange={onPresetChange}
      />
      <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-border xl:mx-2" />
      <div
        className={cn(
          "flex flex-wrap items-center gap-2",
          auctionDisabled && "opacity-50",
        )}
      >
        <span className="text-meta text-muted-foreground">경매 날짜 기준</span>
        <SegmentedControl<AuctionDateBasis>
          label="경매 날짜 기준"
          value={state.auctionDateBasis}
          options={[
            { value: "SHIPMENT", label: "출하일" },
            { value: "AUCTION", label: "낙찰일" },
          ]}
          disabled={loading || auctionDisabled}
          onChange={(auctionDateBasis) =>
            onChange({ ...state, auctionDateBasis })
          }
        />
        <FilterCheck
          checked={netOfCommission}
          className="h-8 text-sm whitespace-nowrap xl:ml-2"
          disabled={loading || auctionDisabled}
          label={`수수료 ${rate} 차감`}
          onChange={(checked) =>
            onChange({
              ...state,
              auctionAmount: checked ? "NET_OF_COMMISSION" : "GROSS",
            })
          }
        />
        {netOfCommission ? (
          <span className="text-meta text-warning">
            추정값 · 낙찰금에서 통상 수수료율을 뺀 금액
          </span>
        ) : null}
      </div>
    </div>
  );

  return (
    <section aria-label="조회 조건" className="shrink-0 px-5 py-2.5">
      <ListFilterToolbar
        activeCount={badges.length}
        appliedBadges={badges}
        leadingControls={controls}
        loading={loading}
        showSearch={false}
        onReset={() => applyFilters(EMPTY_SALES_PERFORMANCE_FILTERS)}
        onResetFilters={() => setFilters(EMPTY_SALES_PERFORMANCE_FILTERS)}
        onSearch={() => applyFilters(filters)}
      >
        <FilterSelect
          label="판매 유형"
          layout="row"
          value={filters.salesType}
          onChange={(value) =>
            setFilters({ ...filters, salesType: value as SalesType | "" })
          }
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
          value={filters.partnerId}
          onChange={(partnerId) => setFilters({ ...filters, partnerId })}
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
          value={filters.genus}
          onChange={(genus) => setFilters({ ...filters, genus })}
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
          value={filters.varietyId}
          onChange={(varietyId) => setFilters({ ...filters, varietyId })}
        >
          <option value="">전체</option>
          {filterOptions?.varieties
            .filter(
              (variety) => !filters.genus || variety.genus === filters.genus,
            )
            .map((variety) => (
              <option key={variety.id} value={variety.id}>
                {variety.name}
              </option>
            ))}
        </FilterSelect>
      </ListFilterToolbar>
    </section>
  );
}

function pickFilters(
  state: SalesPerformanceRouteState,
): SalesPerformanceFilters {
  return {
    salesType: state.salesType,
    partnerId: state.partnerId,
    varietyId: state.varietyId,
    genus: state.genus,
  };
}
