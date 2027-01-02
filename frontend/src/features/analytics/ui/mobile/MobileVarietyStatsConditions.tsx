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
import { varietyStatsChoices } from "../../lib/varietyStatsView";
import type { VarietyStats } from "../../model/types";
import { PeriodForm } from "../PeriodForm";

export function MobileVarietyStatsConditions({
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
  const { specs, partners } = varietyStatsChoices(stats, data);

  return (
    <section
      aria-label="통계 조건"
      className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-border bg-white px-3 py-2"
    >
      <div className="flex w-full min-w-0 items-center gap-3">
        <button
          type="button"
          className="flex h-11 shrink-0 items-center gap-0.5 rounded-md border border-input bg-white pr-3 pl-1.5 text-sm font-semibold hover:bg-muted"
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
      <div className="grid w-full grid-cols-2 items-center gap-2">
        <Choice
          label="규격"
          className="col-span-2"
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
        className="w-full"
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
        className="h-11 min-w-0 flex-1 rounded-md border border-input bg-white px-2 text-base font-normal text-foreground"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">전체</option>
        {children}
      </select>
    </label>
  );
}
