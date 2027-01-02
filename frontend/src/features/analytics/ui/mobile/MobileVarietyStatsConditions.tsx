"use client";

import { useState, type FormEvent } from "react";
import { cn } from "@/shared/lib/cn";
import { FilterSelect } from "@/shared/ui/FilterControls";
import { Button } from "@/shared/ui/primitives/button";
import { Dialog, DialogDescription } from "@/shared/ui/primitives/dialog";
import { SheetActions, SheetContent } from "@/shared/ui/primitives/sheet";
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
import { PhonePeriodButton } from "./PhonePeriodButton";

/** The applied conditions in two lines; they change in a sheet. */
export function MobileVarietyStatsConditions({
  stats,
  data,
  onChange,
}: {
  stats: VarietyStatsRouteState;
  data?: VarietyStats;
  onChange: (stats: VarietyStatsRouteState) => void;
}) {
  const [open, setOpen] = useState(false);
  const applied = {
    ...stats,
    from: data?.range?.from ?? stats.from,
    to: data?.range?.to ?? stats.to,
  };
  const { partners } = varietyStatsChoices(stats, data);
  const spec = stats.spec === UNSPECIFIED_SPEC ? specLabel(null) : stats.spec;
  const partner = partners.find((item) => item.id === stats.partnerId)?.name;

  return (
    <section aria-label="통계 조건" className="px-3 pt-2.5 pb-2">
      <PhonePeriodButton
        from={applied.from}
        to={applied.to}
        onClick={() => setOpen(true)}
      />
      <p className="pt-1.5 text-sm text-muted-foreground">
        규격 {spec || "전체"} · 판매 유형{" "}
        {stats.salesType ? SALES_TYPE_LABELS[stats.salesType] : "전체"} · 판매처{" "}
        {partner ?? "전체"}
      </p>
      <Dialog open={open} onOpenChange={setOpen}>
        <SheetContent title="통계 조건">
          <ConditionsForm
            applied={applied}
            data={data}
            onApply={(next) => {
              onChange(next);
              setOpen(false);
            }}
          />
        </SheetContent>
      </Dialog>
    </section>
  );
}

/** Mounted with the sheet, so each opening starts from the applied conditions. */
function ConditionsForm({
  applied,
  data,
  onApply,
}: {
  applied: VarietyStatsRouteState;
  data?: VarietyStats;
  onApply: (stats: VarietyStatsRouteState) => void;
}) {
  const [form, setForm] = useState(applied);
  const { specs, partners } = varietyStatsChoices(applied, data);
  const invalid = Boolean(form.from && form.to && form.from > form.to);
  const incomplete = !form.from || !form.to || invalid;
  const update = (patch: Partial<VarietyStatsRouteState>) =>
    setForm((current) => ({ ...current, ...patch }));
  const dateClass = cn(
    "h-11 w-full min-w-0 rounded-sm border bg-white px-2 text-base tabular-nums",
    invalid ? "border-destructive" : "border-input",
  );

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!incomplete) onApply(form);
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={submit}>
      <DialogDescription className="sr-only">
        기간과 규격, 판매 유형, 판매처를 고른 뒤 조회합니다.
      </DialogDescription>
      <fieldset>
        <legend className="mb-1 text-sm text-foreground-subtle">기간</legend>
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5">
          <input
            aria-label="시작일"
            aria-invalid={invalid || undefined}
            className={dateClass}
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
            aria-invalid={invalid || undefined}
            className={dateClass}
            min={form.from || undefined}
            type="date"
            value={form.to}
            onChange={(event) => update({ to: event.target.value })}
          />
        </div>
        {invalid ? (
          <p className="mt-1 text-sm text-destructive">
            시작일이 종료일보다 늦습니다.
          </p>
        ) : null}
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <FilterSelect
          label="규격"
          layout="row"
          value={form.spec}
          onChange={(spec) => update({ spec })}
        >
          <option value="">전체</option>
          {specs.map((spec) => (
            <option key={spec} value={spec}>
              {spec === UNSPECIFIED_SPEC ? specLabel(null) : spec}
            </option>
          ))}
        </FilterSelect>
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
      </div>
      <FilterSelect
        label="판매처"
        layout="row"
        value={form.partnerId}
        onChange={(partnerId) => update({ partnerId })}
      >
        <option value="">전체</option>
        {partners.map((partner) => (
          <option key={partner.id} value={partner.id}>
            {partner.name}
          </option>
        ))}
      </FilterSelect>
      <SheetActions>
        <Button
          type="submit"
          className="h-12 w-full text-base"
          disabled={incomplete}
        >
          조회
        </Button>
      </SheetActions>
    </form>
  );
}
