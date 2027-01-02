"use client";

import { EmptyListState } from "@/shared/ui/EmptyListState";
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { WorkOperationSummary } from "@/entities/farm/types";
import { cn } from "@/shared/lib/cn";
import { useUrlSearchParamsWriter } from "@/shared/lib/useUrlSearchParamsWriter";
import { useMobileLayout } from "@/shared/lib/useMobileLayout";
import { pushMobileDetailPanel } from "@/shared/lib/mobileDetailPanel";
import { calendarCells, includesDate } from "../../lib/workCalendar";
import { PhoneWorkCalendar } from "../mobile/PhoneWorkCalendar";
import type { WorkRecordUrlState } from "../../lib/workRecordUrlState";
import { useWorkOperationActions } from "../../model/operation/useWorkOperationActions";
import { workOperationCalendarQueryOptions } from "../../model/workRecordQueryOptions";
import { TabError, TabLayout, TabSplit } from "@/shared/ui/TabLayout";
import { WorkFilters } from "../WorkFilters";
import { useWorkFilters } from "../../model/operation/useWorkFilters";
import { FilterResetButton } from "@/shared/ui/FilterControls";
import {
  operationStatusLabel,
  operationStatusTone,
} from "../common/workOperationLabels";
import { WorkOperationDetailPanel } from "../detail/WorkOperationDetailPanel";
import { PhoneTopBar } from "@/shared/ui/PhoneTopBar";
import { Button } from "@/shared/ui/primitives/button";

const WEEKDAYS = ["월", "화", "수", "목", "금", "토", "일"];

export function WorkOperationCalendarView({
  headerActions,
  routeState,
  viewControl,
}: {
  headerActions?: ReactNode;
  routeState: WorkRecordUrlState;
  viewControl?: ReactNode;
}) {
  const writeUrlParams = useUrlSearchParamsWriter();
  const operationsQuery = useQuery(
    workOperationCalendarQueryOptions(routeState),
  );
  const operations = operationsQuery.data ?? [];
  const actions = useWorkOperationActions();
  const mobile = useMobileLayout() === true;
  const month = routeState.month;
  const filters = useWorkFilters(routeState);
  const loading = operationsQuery.isFetching || actions.loading;
  const error =
    actions.error ??
    (operationsQuery.error instanceof Error
      ? operationsQuery.error.message
      : null);

  function changeMonth(offset: number) {
    const [year, monthNumber] = month.split("-").map(Number);
    const next = new Date(Date.UTC(year, monthNumber - 1 + offset, 1));
    const nextMonth = next.toISOString().slice(0, 7);
    writeUrlParams((params) => {
      params.set("month", nextMonth);
      params.delete("day");
    });
  }

  function resetAllFilters() {
    actions.clearSelection();
    filters.reset();
  }

  const cells = calendarCells(month);
  const countLabel = loading
    ? "확인 중"
    : `${operations.length.toLocaleString()}건`;
  const monthControl = (
    <div className="flex items-center gap-1 max-lg:w-full lg:gap-0">
      <Button
        aria-label="이전 달"
        variant="outline"
        size="icon-sm"
        className="max-lg:size-11 lg:rounded-r-none"
        type="button"
        onClick={() => changeMonth(-1)}
      >
        <ChevronLeft className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
      </Button>
      <h2 className="text-center text-base font-semibold text-foreground max-lg:flex-1 lg:flex lg:h-8 lg:min-w-20 lg:items-center lg:justify-center lg:border-y lg:border-input lg:text-sm lg:tabular-nums">
        {mobile ? monthLabel(month) : month}
      </h2>
      <Button
        aria-label="다음 달"
        variant="outline"
        size="icon-sm"
        className="max-lg:size-11 lg:rounded-l-none"
        type="button"
        onClick={() => changeMonth(1)}
      >
        <ChevronRight
          className="h-4 w-4"
          strokeWidth={1.8}
          aria-hidden="true"
        />
      </Button>
    </div>
  );

  return (
    <TabLayout>
      <TabError message={error} />

      <TabSplit
        flush
        mobileDetail
        resizeKey="work.calendar"
        selectionInUrl={false}
        columns="lg:grid-cols-[minmax(0,1.42fr)_minmax(22.5rem,1fr)] lg:grid-rows-1"
      >
        <section
          aria-busy={loading}
          className="@container flex h-full min-h-0 min-w-0 flex-col rounded-md border border-border bg-white max-lg:h-auto max-lg:min-h-full max-lg:rounded-none max-lg:border-0 flush:rounded-none flush:border-0 flush:border-r"
        >
          <div className="shrink-0 px-3 py-2 max-lg:py-2.5 flush:px-4">
            <div
              data-list-header
              className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2"
            >
              {mobile ? (
                <>
                  <PhoneTopBar
                    count={`${Number(month.slice(5))}월 ${countLabel}`}
                  >
                    {headerActions}
                  </PhoneTopBar>
                  <div className="basis-full">{viewControl}</div>
                </>
              ) : (
                <div className="flex h-8 items-center gap-1 text-[0.9375rem]">
                  <h2 className="font-semibold">작업</h2>
                  <span className="whitespace-nowrap text-foreground-subtle">
                    {countLabel}
                  </span>
                </div>
              )}
              {mobile ? null : (
                <div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-3 list-line:order-2">
                  {headerActions}
                </div>
              )}
              <div className="basis-full list-line:contents">
                <WorkFilters
                  appliedFilters={routeState.filters}
                  appliedScope={routeState.scope}
                  filters={filters.filters}
                  loading={loading}
                  viewControl={
                    mobile ? (
                      monthControl
                    ) : (
                      <div className="flex items-center gap-4">
                        {viewControl}
                        {monthControl}
                      </div>
                    )
                  }
                  showSearch={false}
                  showPeriod={false}
                  onChange={filters.updateFilter}
                  onRemove={(key) => {
                    actions.clearSelection();
                    filters.removeAppliedFilter(key);
                  }}
                  onReset={resetAllFilters}
                  onResetFilters={() => {
                    actions.clearSelection();
                    filters.removeFilters(["status", "scope"]);
                  }}
                  onSearch={() => {
                    actions.clearSelection();
                    filters.search();
                  }}
                />
              </div>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-auto bg-white">
            {operationsQuery.isSuccess &&
            !loading &&
            !error &&
            operations.length === 0 ? (
              <div className="flex flex-col items-center gap-3 px-4 py-6 text-sm text-muted-foreground">
                <EmptyListState
                  message="이번 달에 작업이 없습니다."
                  filteredMessage="조건에 맞는 작업이 없습니다."
                  hasAppliedFilters={
                    Boolean(routeState.filters.status) ||
                    routeState.scope === "MANAGEMENT"
                  }
                  action={
                    <FilterResetButton
                      className="lg:mt-0"
                      label="전체 초기화"
                      onClick={resetAllFilters}
                    />
                  }
                />
              </div>
            ) : null}
            <PhoneWorkCalendar
              month={month}
              operations={operations}
              ready={operationsQuery.isSuccess}
              onSelect={(operationId) => {
                actions.select(operationId);
                pushMobileDetailPanel();
              }}
            />
            <div
              className="grid min-h-full min-w-[560px] grid-cols-7 max-lg:hidden"
              style={{
                gridTemplateRows: `1.875rem repeat(${cells.length / 7}, minmax(6rem, auto))`,
              }}
            >
              {WEEKDAYS.map((day) => (
                <div
                  className="sticky top-0 z-10 flex h-7.5 items-center justify-center border-b border-border-subtle bg-white text-meta text-muted-foreground"
                  key={day}
                >
                  {day}
                </div>
              ))}
              {cells.map((date, index) => {
                const dayOperations = date
                  ? operations.filter((operation) =>
                      includesDate(operation, date),
                    )
                  : [];
                return (
                  <div
                    className="min-w-0 border-r border-b border-border-subtle px-1 py-1.5 [&:nth-child(7n)]:border-r-0"
                    key={date ?? `blank-${index}`}
                  >
                    {date ? (
                      <p className="px-1.5 text-meta text-muted-foreground tabular-nums">
                        {Number(date.slice(-2))}
                      </p>
                    ) : null}
                    <div className="mt-0.5 space-y-0.5">
                      {dayOperations.slice(0, 3).map((operation) => (
                        <CalendarOperation
                          key={operation.id}
                          operation={operation}
                          selected={actions.selectedId === operation.id}
                          onSelect={() => actions.select(operation.id)}
                        />
                      ))}
                      {dayOperations.length > 3 ? (
                        <p className="px-1.5 text-meta text-muted-foreground">
                          +{dayOperations.length - 3}건
                        </p>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <WorkOperationDetailPanel
          actions={actions}
          emptyMessage="상세를 확인할 작업을 선택하세요."
        />
      </TabSplit>
    </TabLayout>
  );
}

function monthLabel(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  return `${year}년 ${monthNumber}월`;
}

/** Work still to do is coloured and says its state; finished work is plain text. */
function CalendarOperation({
  operation,
  selected,
  onSelect,
}: {
  operation: WorkOperationSummary;
  selected: boolean;
  onSelect: () => void;
}) {
  const tone = operationStatusTone(operation.status);
  const open = tone === "blue" || tone === "orange";
  return (
    <button
      aria-pressed={selected}
      className={cn(
        "block w-full rounded-sm px-1.5 py-1 text-left text-meta leading-4.5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
        open && "font-semibold",
        tone === "blue" && "bg-info-soft text-info",
        tone === "orange" && "bg-warning-soft text-warning",
        tone === "green" && "text-foreground-subtle hover:bg-panel",
        tone === "gray" && "text-muted-foreground hover:bg-panel",
        selected && "bg-accent font-semibold text-foreground hover:bg-accent",
      )}
      title={operation.title}
      type="button"
      onClick={onSelect}
    >
      <span className="line-clamp-2 break-keep">{operation.title}</span>
      {operation.status !== "COMPLETED" ? (
        <span className="block font-normal">
          {operationStatusLabel(operation.status)}
        </span>
      ) : null}
    </button>
  );
}
