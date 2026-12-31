"use client";

import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import {
  SALES_TYPES,
  type SalesType,
} from "../../lib/salesPerformanceRouteState";
import { SALES_TYPE_LABELS, specLabel } from "../../lib/salesPerformanceView";
import {
  UNSPECIFIED_SPEC,
  type VarietyStatsRouteState,
} from "../../lib/varietyStatsRouteState";
import type { VarietyStats } from "../../model/types";
import { PeriodForm } from "../PeriodForm";

export function VarietyStatsConditions({
  stats,
  data,
  loading,
  onChange,
  onClose,
}: {
  stats: VarietyStatsRouteState;
  data?: VarietyStats;
  loading: boolean;
  onChange: (stats: VarietyStatsRouteState) => void;
  onClose: () => void;
}) {
  const from = data?.range?.from ?? stats.from;
  const to = data?.range?.to ?? stats.to;
  const specs = (data?.specOptions ?? []).map(
    (option) => option.spec || UNSPECIFIED_SPEC,
  );
  const partners = (data?.partnerOptions ?? []).map((option) => ({
    id: String(option.partnerId),
    name: option.partnerName ?? "",
  }));
  // A choice kept from another period may have no sales here; it must still show as chosen.
  if (stats.spec && !specs.includes(stats.spec)) specs.push(stats.spec);
  if (
    stats.partnerId &&
    !partners.some((partner) => partner.id === stats.partnerId)
  )
    partners.push({ id: stats.partnerId, name: "기간에 판매 없는 거래처" });

  return (
    <section
      aria-label="통계 조건"
      className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-border bg-white px-3 py-2"
    >
      <div className="flex min-w-0 items-center gap-3 max-lg:w-full">
        <button
          type="button"
          className="flex h-8 shrink-0 items-center gap-0.5 rounded-md border border-input bg-white pr-3 pl-1.5 text-xs font-semibold hover:bg-muted max-lg:h-11 max-lg:text-sm"
          onClick={onClose}
        >
          <ChevronLeft size={16} aria-hidden="true" />
          목록
        </button>
        <h1 className="min-w-0 truncate text-lg font-bold">
          {data?.varietyName ?? "판매 통계"}
          {data?.genus ? (
            <span className="ml-1.5 text-xs font-normal text-muted-foreground">
              {data.genus}
            </span>
          ) : null}
        </h1>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 max-lg:grid max-lg:w-full max-lg:grid-cols-2 max-lg:gap-2">
        <Choice
          label="규격"
          className="max-lg:col-span-2"
          value={stats.spec}
          onChange={(spec) => onChange({ ...stats, spec })}
        >
          {specs.map((spec) => (
            <option key={spec} value={spec}>
              {spec === UNSPECIFIED_SPEC ? specLabel(null) : spec}
            </option>
          ))}
        </Choice>
        <Choice
          label="판매 유형"
          value={stats.salesType}
          onChange={(value) =>
            onChange({ ...stats, salesType: value as SalesType | "" })
          }
        >
          {SALES_TYPES.map((type) => (
            <option key={type} value={type}>
              {SALES_TYPE_LABELS[type]}
            </option>
          ))}
        </Choice>
        <Choice
          label="판매처"
          value={stats.partnerId}
          onChange={(partnerId) => onChange({ ...stats, partnerId })}
        >
          {partners.map((partner) => (
            <option key={partner.id} value={partner.id}>
              {partner.name}
            </option>
          ))}
        </Choice>
      </div>
      <PeriodForm
        key={`${from}~${to}`}
        className="max-lg:w-full lg:ml-auto"
        appliedFrom={from}
        appliedTo={to}
        loading={loading}
        onApply={(nextFrom, nextTo) =>
          onChange({ ...stats, from: nextFrom, to: nextTo })
        }
      />
    </section>
  );
}

/** 고르면 바로 적용하는 선택. 첫 항목은 전체다. */
function Choice({
  label,
  value,
  className = "",
  children,
  onChange,
}: {
  label: string;
  value: string;
  className?: string;
  children: ReactNode;
  onChange: (value: string) => void;
}) {
  return (
    <label
      className={`flex min-w-0 items-center gap-1.5 text-xs font-semibold text-foreground-subtle ${className}`}
    >
      <span className="shrink-0">{label}</span>
      <select
        className="h-8 min-w-0 rounded-md border border-input bg-white px-2 text-sm font-normal text-foreground max-lg:h-11 max-lg:flex-1 max-lg:text-base lg:max-w-44"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">전체</option>
        {children}
      </select>
    </label>
  );
}
