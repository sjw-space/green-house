"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { Dialog, DialogDescription } from "@/shared/ui/primitives/dialog";
import { SheetActions, SheetContent } from "@/shared/ui/primitives/sheet";
import { FilterSelect } from "@/shared/ui/FilterControls";
import { AppliedFilterBadges } from "@/shared/ui/ListFilterToolbar";
import { TabError } from "@/shared/ui/TabLayout";
import {
  DEFAULT_SALES_PERFORMANCE_STATE,
  EMPTY_SALES_PERFORMANCE_FILTERS,
  periodPresetRange,
  SALES_PERFORMANCE_GROUP_BYS,
  SALES_TYPES,
  type AuctionDateBasis,
  type PeriodPreset,
  type SalesPerformanceGroupBy,
  type SalesPerformanceRouteState,
  type SalesType,
} from "../../lib/salesPerformanceRouteState";
import {
  CHART_METRIC_LABELS,
  formatCompactWon,
  formatNumber,
  formatPercent,
  formatRate,
  formatWon,
  genusColors,
  GROUP_BY_LABELS,
  groupRowsByVariety,
  isUnspecifiedRow,
  metricValue,
  partialMonthNote,
  reportNote,
  rowLabel,
  SALES_TYPE_LABELS,
  shareOf,
  spansMultipleYears,
  specLabel,
  UNLINKED_VARIETY_LABEL,
  type ChartMetric,
} from "../../lib/salesPerformanceView";
import {
  UNSPECIFIED_SPEC,
  varietyStatsKey,
  type OpenVarietyStats,
} from "../../lib/varietyStatsRouteState";
import type {
  SalesPerformance,
  SalesPerformanceFilterOptions,
  SalesPerformanceRow,
} from "../../model/types";
import { filterBadges } from "../../lib/salesPerformanceFilters";
import type { SalesPerformanceScreen } from "../useSalesPerformanceScreen";
import { MobileSalesChart } from "./MobileSalesChart";
import { MobileSalesSummary } from "./MobileSalesSummary";

const PERIOD_PRESETS: { value: PeriodPreset; label: string }[] = [
  { value: "THIS_MONTH", label: "이번 달" },
  { value: "THIS_YEAR", label: "올해" },
  { value: "LAST_12_MONTHS", label: "최근 12개월" },
];
const METRICS: ChartMetric[] = ["AMOUNT", "QUANTITY", "AVERAGE_UNIT_PRICE"];

/**
 * Phone version of 판매 실적: quick periods and a condition sheet on top, the totals, then
 * a month chart or a ranked list per grouping instead of the wide table.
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
    <main className="flex flex-col gap-2">
      <section
        aria-label="조회 조건"
        className="flex flex-col gap-2 rounded-lg border border-border bg-white p-2.5"
      >
        <PhoneSegmented
          label="빠른 기간"
          value={screen.activePreset}
          options={PERIOD_PRESETS}
          disabled={screen.loading}
          onChange={screen.selectPreset}
        />
        <button
          type="button"
          className="flex h-11 items-center gap-1.5 rounded-md border border-input px-2.5 text-left text-sm"
          onClick={() => setConditionsOpen(true)}
        >
          <SlidersHorizontal
            size={18}
            aria-hidden="true"
            className="shrink-0 text-foreground-subtle"
          />
          <span className="min-w-0 flex-1 truncate tabular-nums">
            {appliedFrom
              ? `${shortDate(appliedFrom)} ~ ${shortDate(appliedTo)}`
              : "조회 조건"}
          </span>
          <span className="shrink-0 font-bold text-primary-strong">
            조건 변경
          </span>
        </button>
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
          <MobileSalesSummary
            total={data.total ?? {}}
            netOfCommission={data.auctionAmount === "NET_OF_COMMISSION"}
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
        <legend className="mb-1.5 text-sm font-semibold text-foreground-subtle">
          기간
        </legend>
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
          <p className="mt-1 text-xs text-destructive">
            시작일이 종료일보다 늦습니다.
          </p>
        ) : null}
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <FilterSelect
          label="판매 유형"
          className="h-11 text-base"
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
          className="h-11 text-base"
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
          className="h-11 text-base"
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
          className="h-11 text-base"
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
        <legend className="mb-1.5 text-sm font-semibold text-foreground-subtle">
          경매 날짜 기준
        </legend>
        <PhoneSegmented<AuctionDateBasis>
          label="경매 날짜 기준"
          value={form.auctionDateBasis}
          options={[
            { value: "SHIPMENT", label: "출하일" },
            { value: "AUCTION", label: "낙찰일" },
          ]}
          disabled={auctionDisabled}
          onChange={(auctionDateBasis) => update({ auctionDateBasis })}
        />
        <div className="flex min-h-12 flex-col justify-center rounded-md border border-border px-3 py-1.5">
          <CommissionSwitch
            checked={form.auctionAmount === "NET_OF_COMMISSION"}
            disabled={auctionDisabled}
            label={`수수료 ${formatRate(commissionRate)} 차감`}
            onChange={(checked) =>
              update({
                auctionAmount: checked ? "NET_OF_COMMISSION" : "GROSS",
              })
            }
          />
          <span className="text-xs text-muted-foreground">
            추정값 · 낙찰금에서 통상 수수료율을 뺀 금액
          </span>
        </div>
      </fieldset>
      <SheetActions className="grid grid-cols-[1fr_2fr] gap-2">
        <button
          type="button"
          className="h-12 rounded-md border border-input bg-white text-base"
          onClick={reset}
        >
          초기화
        </button>
        <button
          type="submit"
          className="h-12 rounded-md bg-primary text-base font-semibold text-white disabled:opacity-60"
          disabled={!form.from || !form.to || invalidPeriod}
        >
          조회
        </button>
      </SheetActions>
    </form>
  );
}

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
  const ranked = !monthly && groupBy !== "VARIETY_SPEC";

  return (
    <section
      aria-label="판매 실적"
      aria-busy={screen.loading || undefined}
      className="flex flex-col overflow-hidden rounded-lg border border-border bg-white"
    >
      <div
        role="tablist"
        aria-label="묶는 기준"
        className="flex overflow-x-auto border-b border-border"
      >
        {SALES_PERFORMANCE_GROUP_BYS.map((value) => {
          const selected = value === state.groupBy;
          return (
            <button
              key={value}
              role="tab"
              type="button"
              aria-selected={selected}
              className={cn(
                "h-11 shrink-0 border-b-[3px] px-3 text-sm whitespace-nowrap",
                selected
                  ? "border-primary font-bold text-foreground"
                  : "border-transparent font-semibold text-muted-foreground",
              )}
              onClick={() => {
                if (!selected) screen.navigate({ ...state, groupBy: value });
              }}
            >
              {GROUP_BY_LABELS[value]}
            </button>
          );
        })}
      </div>
      <div className="flex items-center justify-between gap-2 px-3 pt-2.5">
        {/* The month chart has its own title. */}
        {monthly ? (
          <span className="text-xs text-muted-foreground">차트 값</span>
        ) : (
          <h2 className="text-sm font-bold">
            {GROUP_BY_LABELS[groupBy]} {rows.length}개
            {ranked ? (
              <span className="ml-1 text-xs font-medium text-muted-foreground">
                {CHART_METRIC_LABELS[chartMetric]} 순
              </span>
            ) : null}
          </h2>
        )}
        <select
          aria-label={ranked ? "정렬 값" : "표시 값"}
          className="h-9 rounded-md border border-input bg-white px-2 text-base"
          value={chartMetric}
          onChange={(event) =>
            screen.setChartMetric(event.target.value as ChartMetric)
          }
        >
          {METRICS.map((metric) => (
            <option key={metric} value={metric}>
              {CHART_METRIC_LABELS[metric]}
            </option>
          ))}
        </select>
      </div>
      <div className={cn("transition-opacity", screen.loading && "opacity-60")}>
        {rows.length === 0 ? (
          <p className="px-3 py-10 text-center text-sm text-muted-foreground">
            조건에 맞는 판매 실적이 없습니다.
          </p>
        ) : (
          <>
            {monthly ? (
              // A grid item gets a definite height, which the chart's 100% height needs.
              <div className="grid">
                <MobileSalesChart
                  data={data}
                  groupBy={groupBy}
                  metric={chartMetric}
                />
              </div>
            ) : null}
            <RowList
              data={data}
              groupBy={groupBy}
              metric={chartMetric}
              returnedStatsKey={screen.returnedStatsKey}
              onOpenStats={screen.openStats}
            />
          </>
        )}
        <p className="px-3 pt-1 pb-3 text-xs text-muted-foreground">
          {reportNote(groupBy, data.auctionDateBasis)}
        </p>
        {data.truncated ? (
          <p className="px-3 pb-3 text-xs font-semibold text-warning">
            행이 많아 앞의 {rows.length}개만 표시합니다. 합계는 전체 기준입니다.
          </p>
        ) : null}
      </div>
    </section>
  );
}

function RowList({
  data,
  groupBy,
  metric,
  returnedStatsKey,
  onOpenStats,
}: {
  data: SalesPerformance;
  groupBy: SalesPerformanceGroupBy;
  metric: ChartMetric;
  returnedStatsKey: string | null;
  onOpenStats: OpenVarietyStats;
}) {
  const rows = data.rows ?? [];
  const from = data.range?.from ?? "";
  const to = data.range?.to ?? "";
  const totalAmount = data.total?.amount ?? 0;
  const withYear = spansMultipleYears(from, to);
  const colors = genusColors(rows);

  const statsOf = (varietyId: number | null | undefined, spec = "") =>
    varietyId == null
      ? undefined
      : {
          returned: varietyStatsKey(varietyId, spec) === returnedStatsKey,
          onOpen: () => onOpenStats(varietyId, spec),
        };

  if (groupBy === "VARIETY_SPEC") {
    return (
      <div className="px-3">
        {groupRowsByVariety(rows, data.varietySubtotals ?? []).map(
          (section) => {
            const name = section.varietyName || UNLINKED_VARIETY_LABEL;
            const color = colors.get(section.genus);
            const onlySpec = section.single ? section.rows[0].spec : null;
            return (
              <section key={section.varietyId ?? "unlinked"} aria-label={name}>
                <RowItem
                  heading
                  muted={section.varietyId === null}
                  label={
                    <>
                      <span aria-hidden="true" style={{ color }}>
                        ●
                      </span>{" "}
                      {name}
                      {onlySpec ? ` ${onlySpec}` : null}
                      <GenusNote genus={section.genus} />
                    </>
                  }
                  row={section.single ? section.rows[0] : section.subtotal}
                  metric={metric}
                  share={shareOf(
                    (section.single ? section.rows[0] : section.subtotal)
                      ?.amount,
                    totalAmount,
                  )}
                  color={color}
                  stats={statsOf(section.varietyId)}
                />
                {section.single ? null : (
                  <ul>
                    {section.rows.map((row, index) => (
                      <RowItem
                        key={index}
                        indent
                        muted={!row.spec}
                        label={specLabel(row.spec)}
                        row={row}
                        metric={metric}
                        share={shareOf(row.amount, totalAmount)}
                        color={color}
                        stats={statsOf(
                          section.varietyId,
                          row.spec || UNSPECIFIED_SPEC,
                        )}
                      />
                    ))}
                  </ul>
                )}
              </section>
            );
          },
        )}
      </div>
    );
  }

  const monthly = groupBy === "MONTH";
  const ordered = monthly ? rows : sortByMetric(rows, metric);
  const List = monthly ? "ul" : "ol";
  return (
    <List className="px-3">
      {ordered.map((row, index) => (
        <RowItem
          key={index}
          rank={monthly ? undefined : index + 1}
          muted={isUnspecifiedRow(row, groupBy)}
          label={
            <>
              {rowLabel(row, groupBy, withYear)}
              {monthly && row.partialPeriod ? (
                <span className="ml-1 text-xs font-normal text-muted-foreground">
                  ({partialMonthNote(row.month ?? "", from, to)})
                </span>
              ) : null}
              {groupBy === "VARIETY" ? <GenusNote genus={row.genus} /> : null}
            </>
          }
          row={row}
          metric={metric}
          share={monthly ? undefined : shareOf(row.amount, totalAmount)}
          color={
            groupBy === "GENUS" ? colors.get(row.genus ?? null) : undefined
          }
          stats={groupBy === "VARIETY" ? statsOf(row.varietyId) : undefined}
        />
      ))}
    </List>
  );
}

function GenusNote({ genus }: { genus?: string | null }) {
  return genus ? (
    <span className="ml-1 text-xs font-normal text-muted-foreground">
      {genus}
    </span>
  ) : null;
}

function RowItem({
  label,
  row,
  metric,
  share,
  color = "#16853b",
  rank,
  heading = false,
  indent = false,
  muted = false,
  stats,
}: {
  label: ReactNode;
  row: SalesPerformanceRow | null;
  metric: ChartMetric;
  share?: number;
  color?: string;
  rank?: number;
  heading?: boolean;
  indent?: boolean;
  muted?: boolean;
  /** Opens the sales statistics of the row; offered once the row is pressed. */
  stats?: { returned: boolean; onOpen: () => void };
}) {
  const Tag = heading ? "div" : "li";
  // The list rounds sales to 만 원; pressing a row spells the amount out.
  const [exact, setExact] = useState(stats?.returned ?? false);
  const content = (
    <>
      <span className="flex items-baseline gap-2">
        {rank != null ? (
          <span className="w-5 shrink-0 text-xs font-bold text-muted-foreground tabular-nums">
            {rank}
          </span>
        ) : null}
        <span
          className={cn(
            "min-w-0 flex-1 truncate text-sm",
            heading || rank != null ? "font-bold" : "font-semibold",
            muted && "text-muted-foreground",
          )}
        >
          {label}
        </span>
        <span className="shrink-0 text-sm font-bold tabular-nums">
          {row ? formatMetric(row, metric) : "-"}
        </span>
        {row ? (
          <ChevronDown
            size={14}
            aria-hidden="true"
            className={cn(
              "shrink-0 self-center text-muted-foreground",
              exact && "rotate-180",
            )}
          />
        ) : null}
      </span>
      {row ? (
        <span className={cn("mt-1 block", rank != null && "ml-7")}>
          <span className="flex items-baseline justify-between gap-2 text-xs text-foreground-subtle tabular-nums">
            <span className="flex min-w-0 flex-wrap gap-x-1">
              {otherMetrics(row, metric).map((text, index, all) => (
                <span key={text} className="whitespace-nowrap">
                  {text}
                  {index < all.length - 1 ? " ·" : ""}
                </span>
              ))}
            </span>
            {share != null ? (
              <span className="shrink-0 text-muted-foreground">
                {formatPercent(share)}
              </span>
            ) : null}
          </span>
          {share != null ? (
            <span
              aria-hidden="true"
              className="mt-1.5 block h-1 overflow-hidden rounded-full bg-neutral-soft"
            >
              <span
                className="block h-full"
                style={{
                  width: `${Math.min(Math.max(share, 0), 1) * 100}%`,
                  background: color,
                }}
              />
            </span>
          ) : null}
          {exact ? (
            <span className="mt-1.5 flex justify-between gap-2 rounded bg-muted px-2 py-1.5 text-sm tabular-nums">
              <span className="text-foreground-subtle">매출</span>
              <strong>{formatWon(row.amount)}</strong>
            </span>
          ) : null}
        </span>
      ) : null}
    </>
  );
  return (
    <Tag
      className={cn(
        "border-t border-border-subtle first:border-t-0",
        heading && "-mx-3 bg-muted px-3",
        indent && "pl-4",
      )}
    >
      {row ? (
        <button
          type="button"
          aria-expanded={exact}
          className="block w-full py-2.5 text-left"
          onClick={() => setExact(!exact)}
        >
          {content}
        </button>
      ) : (
        <div className="py-2.5">{content}</div>
      )}
      {stats && exact ? (
        <button
          type="button"
          autoFocus={stats.returned}
          className="mb-2.5 h-11 w-full rounded-md border border-input bg-white text-sm font-semibold text-primary-strong"
          onClick={stats.onOpen}
        >
          판매 통계 보기
        </button>
      ) : null}
    </Tag>
  );
}

function PhoneSegmented<T extends string>({
  label,
  value,
  options,
  disabled = false,
  onChange,
}: {
  label: string;
  value: T | null;
  options: { value: T; label: string }[];
  disabled?: boolean;
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex rounded-md border border-input bg-muted p-0.5"
    >
      {options.map((option) => {
        const pressed = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={pressed}
            disabled={disabled}
            className={cn(
              "h-10 flex-1 rounded text-sm whitespace-nowrap disabled:opacity-60",
              pressed
                ? "bg-white font-bold text-primary-strong shadow-sm"
                : "font-semibold text-muted-foreground",
            )}
            onClick={() => {
              if (!pressed) onChange(option.value);
            }}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function sortByMetric(rows: SalesPerformanceRow[], metric: ChartMetric) {
  return rows
    .map((row, index) => ({ row, index }))
    .sort(
      (left, right) =>
        metricValue(right.row, metric) - metricValue(left.row, metric) ||
        left.index - right.index,
    )
    .map(({ row }) => row);
}

function formatMetric(row: SalesPerformanceRow, metric: ChartMetric) {
  switch (metric) {
    case "AMOUNT":
      return formatCompactWon(row.amount ?? 0);
    case "QUANTITY":
      return formatNumber(row.quantity);
    case "AVERAGE_UNIT_PRICE":
      return formatWon(row.averageUnitPrice);
  }
}

/** The values not shown as the main number, in the table's column order. */
function otherMetrics(row: SalesPerformanceRow, metric: ChartMetric) {
  return [
    metric === "AMOUNT" ? null : formatCompactWon(row.amount ?? 0),
    metric === "QUANTITY" ? null : `수량 ${formatNumber(row.quantity)}`,
    `${formatNumber(row.slipCount)}건`,
    metric === "AVERAGE_UNIT_PRICE"
      ? null
      : `평균 ${formatWon(row.averageUnitPrice)}`,
  ].filter((text) => text !== null);
}

function shortDate(value: string) {
  return value.slice(2);
}

function dateInput(invalid: boolean) {
  return cn(
    "h-11 w-full min-w-0 rounded-md border bg-white px-2 text-base tabular-nums",
    invalid ? "border-destructive" : "border-input",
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
