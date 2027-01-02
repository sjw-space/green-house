import type { ReactNode } from "react";
import { Button } from "@/shared/ui/primitives/button";
import { NativeSelect } from "@/shared/ui/primitives/native-select";
import {
  SALES_TYPES,
  type SalesType,
} from "../../lib/salesPerformanceRouteState";
import { SALES_TYPE_LABELS, specLabel } from "../../lib/salesPerformanceView";
import { UNSPECIFIED_SPEC } from "../../lib/varietyStatsRouteState";
import { varietyStatsChoices } from "../../lib/varietyStatsView";
import { PeriodForm } from "../PeriodForm";
import type { VarietyStatsView } from "./VarietyStatsPage";

/** 품종 이름과 조건. 한 줄에 들어가지 않으면 조건이 아랫줄로 간다. */
export function VarietyStatsHeader({ screen }: { screen: VarietyStatsView }) {
  const { stats, data, loading, onChange, onClose } = screen;
  const from = data?.range?.from ?? stats.from;
  const to = data?.range?.to ?? stats.to;
  const { specs, partners } = varietyStatsChoices(stats, data);

  return (
    <div className="@container shrink-0 px-5 py-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <div className="flex min-w-0 items-center gap-3">
          <Button size="sm" variant="outline" onClick={onClose}>
            목록
          </Button>
          <div className="flex min-w-0 flex-col @min-[74rem]:flex-col-reverse">
            <h1 className="text-xl leading-7 font-bold break-keep">
              {data?.varietyName ?? "판매 통계"}
            </h1>
            {data ? (
              <p className="text-meta text-muted-foreground">
                판매 통계{data.genus ? ` · ${data.genus}` : null}
              </p>
            ) : null}
          </div>
        </div>
        <section
          aria-label="통계 조건"
          className="flex w-full flex-wrap items-center gap-x-3.5 gap-y-2 @min-[74rem]:ml-auto @min-[74rem]:w-auto"
        >
          <Choice
            label="규격"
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
          <PeriodForm
            key={`${from}~${to}`}
            className="ml-auto"
            appliedFrom={from}
            appliedTo={to}
            loading={loading}
            onApply={(nextFrom, nextTo) =>
              onChange({ ...stats, from: nextFrom, to: nextTo })
            }
          />
        </section>
      </div>
    </div>
  );
}

/** 고르면 바로 적용하는 선택. 첫 항목은 전체다. */
function Choice({
  label,
  value,
  children,
  onChange,
}: {
  label: string;
  value: string;
  children: ReactNode;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex min-w-0 items-center gap-1.5 text-meta text-muted-foreground">
      <span className="shrink-0">{label}</span>
      <NativeSelect
        drawn
        className="h-8 w-auto max-w-56 min-w-24"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">전체</option>
        {children}
      </NativeSelect>
    </label>
  );
}
