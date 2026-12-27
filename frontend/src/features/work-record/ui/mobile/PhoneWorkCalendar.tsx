"use client";

import { useSearchParams } from "next/navigation";
import type { WorkOperationSummary } from "@/entities/farm/types";
import { useUrlSearchParamsWriter } from "@/shared/lib/useUrlSearchParamsWriter";
import { useRuntimeContext } from "@/shared/runtime/RuntimeContext";
import {
  calendarCells,
  calendarDay,
  includesDate,
} from "../../lib/workCalendar";
import { operationStatusLabel } from "../common/workOperationLabels";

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
      <div className="grid grid-cols-7 border-b border-border text-center">
        {WEEKDAYS.map((weekday) => (
          <span
            className="bg-muted py-1.5 text-xs font-semibold text-[#4b584f]"
            key={weekday}
          >
            {weekday}
          </span>
        ))}
        {cells.map((date, index) => {
          if (!date) return <span key={`blank-${index}`} />;
          const count = operations.filter((operation) =>
            includesDate(operation, date),
          ).length;
          const selected = date === day;
          return (
            <button
              aria-label={`${dayLabel(date)}, 작업 ${count}건`}
              aria-pressed={selected}
              className={`flex min-h-12 flex-col items-center gap-0.5 rounded-md py-1 ${
                selected ? "bg-primary text-white" : "text-foreground"
              }`}
              key={date}
              type="button"
              onClick={() =>
                writeUrlParams((params) => params.set("day", date))
              }
            >
              <span
                className={`text-sm font-semibold ${
                  date === businessDate ? "underline underline-offset-4" : ""
                }`}
              >
                {Number(date.slice(-2))}
              </span>
              {count > 0 ? (
                <span
                  className={`rounded-full px-1.5 text-[11px] leading-4 font-bold whitespace-nowrap ${
                    selected
                      ? "bg-white text-primary"
                      : "bg-secondary text-[#2d5a3b]"
                  }`}
                >
                  {count}건
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <section aria-live="polite" className="px-3 py-3">
        <h3 className="text-sm font-bold text-foreground">
          {dayLabel(day)}
          {ready ? (
            <span className="ml-2 font-semibold text-muted-foreground">
              {dayOperations.length}건
            </span>
          ) : null}
        </h3>
        {!ready ? (
          <p className="mt-3 text-sm text-muted-foreground">
            작업을 불러오는 중입니다.
          </p>
        ) : dayOperations.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            이날은 작업이 없습니다.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-border-subtle rounded-md border border-border">
            {dayOperations.map((operation) => (
              <li key={operation.id}>
                <button
                  className="flex min-h-12 w-full items-center gap-2 px-3 py-2 text-left"
                  type="button"
                  onClick={() => onSelect(operation.id)}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold text-foreground">
                      {operation.title}
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      {operation.workType}
                      {operation.plannedEndDate &&
                      operation.plannedEndDate !== operation.plannedStartDate
                        ? ` · ${shortDay(operation.plannedStartDate)}~${shortDay(operation.plannedEndDate)}`
                        : ""}
                    </span>
                  </span>
                  <span className="shrink-0 rounded bg-border-subtle px-2 py-1 text-[11px] font-bold text-[#435047]">
                    {operationStatusLabel(operation.status)}
                  </span>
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
