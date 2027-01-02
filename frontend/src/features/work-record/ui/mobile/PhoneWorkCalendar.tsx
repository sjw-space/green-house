"use client";

import { useSearchParams } from "next/navigation";
import { ChevronRight } from "lucide-react";
import type { WorkOperationSummary } from "@/entities/farm/types";
import { useUrlSearchParamsWriter } from "@/shared/lib/useUrlSearchParamsWriter";
import { useRuntimeContext } from "@/shared/runtime/RuntimeContext";
import {
  calendarCells,
  calendarDay,
  includesDate,
} from "../../lib/workCalendar";
import { PhoneRow } from "@/shared/ui/PhoneRow";
import { WorkStatusBadge } from "../common/WorkStatusBadge";

const WEEKDAYS = ["월", "화", "수", "목", "금", "토", "일"];

/** A month of work counts that fits a phone, with the chosen day's work listed below it. */
export function PhoneWorkCalendar({
  month,
  operations,
  ready,
  onSelect,
}: {
  month: string;
  operations: WorkOperationSummary[];
  ready: boolean;
  onSelect: (operationId: number) => void;
}) {
  const { businessDate } = useRuntimeContext();
  const requestedDay = useSearchParams().get("day");
  const writeUrlParams = useUrlSearchParamsWriter();
  const cells = calendarCells(month);
  const day = calendarDay(requestedDay, month, businessDate, operations);
  const dayOperations = operations.filter((operation) =>
    includesDate(operation, day),
  );

  return (
    <div className="lg:hidden">
      <div className="grid grid-cols-7 border-t border-b border-border-strong border-t-border-subtle text-center">
        {WEEKDAYS.map((weekday) => (
          <span className="py-1 text-meta text-muted-foreground" key={weekday}>
            {weekday}
          </span>
        ))}
        {cells.map((date, index) => {
          if (!date)
            return (
              <span
                className="border-t border-border-subtle"
                key={`blank-${index}`}
              />
            );
          const count = operations.filter((operation) =>
            includesDate(operation, date),
          ).length;
          const selected = date === day;
          return (
            <button
              aria-label={`${dayLabel(date)}, 작업 ${count}건`}
              aria-pressed={selected}
              className={`flex min-h-12 flex-col items-center border-t border-border-subtle py-1 text-foreground ${
                selected
                  ? "bg-accent outline-2 -outline-offset-2 outline-primary"
                  : ""
              }`}
              key={date}
              type="button"
              onClick={() =>
                writeUrlParams((params) => params.set("day", date))
              }
            >
              <span
                className={`text-base leading-5.5 ${selected ? "font-semibold" : ""} ${
                  date === businessDate ? "underline underline-offset-4" : ""
                }`}
              >
                {Number(date.slice(-2))}
              </span>
              {count > 0 ? (
                <span className="text-meta leading-4.5 font-semibold whitespace-nowrap text-primary-strong">
                  {count}건
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <section aria-live="polite">
        <h3 className="border-b border-border-subtle px-3 py-3 text-base font-semibold text-foreground">
          {dayLabel(day)}
          {ready ? (
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              {dayOperations.length}건
            </span>
          ) : null}
        </h3>
        {!ready ? (
          <p className="px-3 py-4 text-sm text-muted-foreground">
            작업을 불러오는 중입니다.
          </p>
        ) : dayOperations.length === 0 ? (
          <p className="px-3 py-4 text-sm text-muted-foreground">
            이날은 작업이 없습니다.
          </p>
        ) : (
          <ul>
            {dayOperations.map((operation) => (
              <li key={operation.id} className="border-b border-border-subtle">
                <button
                  className="flex w-full items-start gap-2 px-3 py-2.5 text-left"
                  type="button"
                  onClick={() => onSelect(operation.id)}
                >
                  <span className="min-w-0 flex-1">
                    <PhoneRow
                      title={operation.title}
                      status={<WorkStatusBadge status={operation.status} />}
                      sub={`${operation.workType}${
                        operation.plannedEndDate &&
                        operation.plannedEndDate !== operation.plannedStartDate
                          ? ` · ${shortDay(operation.plannedStartDate)}~${shortDay(operation.plannedEndDate)}`
                          : ""
                      }`}
                    />
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    className="mt-0.5 size-5 shrink-0 text-muted-foreground"
                    strokeWidth={1.8}
                  />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function dayLabel(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  const weekday =
    WEEKDAYS[(new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7];
  return `${month}월 ${day}일 (${weekday})`;
}

function shortDay(date: string) {
  return `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;
}
