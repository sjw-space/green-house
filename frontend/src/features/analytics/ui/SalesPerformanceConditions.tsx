"use client";

import { useState, type FormEvent } from "react";
import { cn } from "@/shared/lib/cn";
import { FilterSelect } from "@/shared/ui/FilterControls";
import {
  ListFilterToolbar,
  type AppliedFilterBadge,
} from "@/shared/ui/ListFilterToolbar";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import {
  activePeriodPreset,
  EMPTY_SALES_PERFORMANCE_FILTERS,
  periodPresetRange,
  SALES_TYPES,
  type AuctionDateBasis,
  type PeriodPreset,
  type SalesPerformanceFilters,
  type SalesPerformanceRouteState,
  type SalesType,
} from "../lib/salesPerformanceRouteState";
import {
  formatRate,
  genusLabel,
  SALES_TYPE_LABELS,
} from "../lib/salesPerformanceView";
import type { SalesPerformanceFilterOptions } from "../model/types";

const PERIOD_PRESETS: { value: PeriodPreset; label: string }[] = [
  { value: "THIS_MONTH", label: "이번 달" },
  { value: "THIS_YEAR", label: "올해" },
  { value: "LAST_12_MONTHS", label: "최근 12개월" },
];

const FILTER_KEYS = ["salesType", "partnerId", "varietyId", "genus"] as const;

/** 조건 막대. 입력 중인 기간·필터는 지역 상태이고 적용하면 URL로 넘긴다. URL이 바뀌면 key로 다시 만든다. */
export function SalesPerformanceConditions({
  state,
  businessDate,
  appliedFrom,
  appliedTo,
  commissionRate,
  filterOptions,
  loading,
  onChange,
}: {
  state: SalesPerformanceRouteState;
  businessDate: string;
  appliedFrom: string;
  appliedTo: string;
  commissionRate?: number;
  filterOptions?: SalesPerformanceFilterOptions;
  loading: boolean;
  onChange: (state: SalesPerformanceRouteState) => void;
}) {
  const [from, setFrom] = useState(appliedFrom);
  const [to, setTo] = useState(appliedTo);
  const [filters, setFilters] = useState<SalesPerformanceFilters>(
    pickFilters(state),
  );
  const invalidPeriod = Boolean(from && to && from > to);
  const preset = activePeriodPreset(appliedFrom, appliedTo, businessDate);
  const auctionDisabled = state.salesType === "DIRECT";
  const rate = formatRate(commissionRate);

  function applyPeriod(event: FormEvent) {
    event.preventDefault();
    if (!from || !to || invalidPeriod) return;
    onChange({ ...state, from, to });
  }

  function applyFilters(next: SalesPerformanceFilters) {
    onChange({ ...state, ...next });
  }

  const badges = filterBadges(state, filterOptions, (keys) =>
    applyFilters({
      ...pickFilters(state),
      ...Object.fromEntries(keys.map((key) => [key, ""])),
    }),
  );

  const periodControls = (
    <div className="flex flex-wrap items-center gap-2">
      <form className="flex items-center gap-2" onSubmit={applyPeriod}>
        <span className="text-xs font-semibold text-foreground-subtle">
          기간
        </span>
        <div
          className={cn(
            "flex h-8 items-center gap-1 rounded-md border bg-white px-2 text-sm",
            invalidPeriod ? "border-destructive" : "border-input",
          )}
        >
          <input
            aria-label="시작일"
            aria-invalid={invalidPeriod || undefined}
            className="w-[7.5rem] bg-transparent tabular-nums outline-none"
            max={to || undefined}
            type="date"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
          />
          <span aria-hidden="true" className="text-muted-foreground">
            ~
          </span>
          <input
            aria-label="종료일"
            aria-invalid={invalidPeriod || undefined}
            className="w-[7.5rem] bg-transparent tabular-nums outline-none"
            min={from || undefined}
            type="date"
            value={to}
            onChange={(event) => setTo(event.target.value)}
          />
        </div>
        <button
          className="h-8 rounded-md bg-primary px-4 text-xs font-semibold text-white disabled:opacity-60"
          disabled={
            loading ||
            invalidPeriod ||
            !from ||
            !to ||
            (from === appliedFrom && to === appliedTo)
          }
          type="submit"
        >
          조회
        </button>
      </form>
      <SegmentedControl
        label="빠른 기간"
        value={preset ?? ("" as PeriodPreset)}
        options={PERIOD_PRESETS}
        disabled={loading}
        onChange={(value) =>
          onChange({ ...state, ...periodPresetRange(value, businessDate) })
        }
      />
    </div>
  );

  return (
    <section
      aria-label="조회 조건"
      className="flex flex-col gap-2 rounded-lg border border-border bg-white px-3 py-2"
    >
      <ListFilterToolbar
        activeCount={badges.length}
        appliedBadges={badges}
        leadingControls={periodControls}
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
      <div
        className={cn(
          "flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border-subtle pt-2",
          auctionDisabled && "opacity-50",
        )}
      >
        <span className="text-xs font-semibold text-foreground-subtle">
          경매
        </span>
        <span className="text-xs text-muted-foreground">날짜 기준</span>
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
        <span aria-hidden="true" className="h-5 w-px bg-border" />
        <CommissionSwitch
          checked={state.auctionAmount === "NET_OF_COMMISSION"}
          disabled={loading || auctionDisabled}
          label={`수수료 ${rate} 차감`}
          onChange={(checked) =>
            onChange({
              ...state,
              auctionAmount: checked ? "NET_OF_COMMISSION" : "GROSS",
            })
          }
        />
        {state.auctionAmount === "NET_OF_COMMISSION" ? (
          <span className="text-xs font-semibold text-warning">
            추정값 · 낙찰금에서 통상 수수료율을 뺀 금액
          </span>
        ) : null}
      </div>
    </section>
  );
}

function CommissionSwitch({
  checked,
  disabled,
  label,
  onChange,
}: {
  checked: boolean;
  disabled: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      aria-checked={checked}
      className="inline-flex h-8 items-center gap-2 text-xs font-semibold text-foreground disabled:cursor-not-allowed"
      disabled={disabled}
      role="switch"
      type="button"
      onClick={() => onChange(!checked)}
    >
      <span
        aria-hidden="true"
        className={cn(
          "relative inline-block h-5 w-9 rounded-full transition-colors",
          checked ? "bg-primary" : "bg-neutral-soft ring-1 ring-input",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-[left]",
            checked ? "left-[1.125rem]" : "left-0.5",
          )}
        />
      </span>
      {label}
    </button>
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

function filterBadges(
  state: SalesPerformanceRouteState,
  options: SalesPerformanceFilterOptions | undefined,
  onRemove: (keys: readonly (typeof FILTER_KEYS)[number][]) => void,
): AppliedFilterBadge[] {
  const badges: AppliedFilterBadge[] = [];
  if (state.salesType)
    badges.push({
      key: "salesType",
      label: `판매 유형: ${SALES_TYPE_LABELS[state.salesType]}`,
      onRemove: () => onRemove(["salesType"]),
    });
  if (state.partnerId) {
    const name = options?.partners.find(
      (partner) => String(partner.id) === state.partnerId,
    )?.name;
    badges.push({
      key: "partnerId",
      label: `거래처: ${name ?? `#${state.partnerId}`}`,
      onRemove: () => onRemove(["partnerId"]),
    });
  }
  if (state.genus)
    badges.push({
      key: "genus",
      label: `속: ${genusLabel(state.genus)}`,
      onRemove: () => onRemove(["genus"]),
    });
  if (state.varietyId) {
    const name = options?.varieties.find(
      (variety) => String(variety.id) === state.varietyId,
    )?.name;
    badges.push({
      key: "varietyId",
      label: `품종: ${name ?? `#${state.varietyId}`}`,
      onRemove: () => onRemove(["varietyId"]),
    });
  }
  return badges;
}
