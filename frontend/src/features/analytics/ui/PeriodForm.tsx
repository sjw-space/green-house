"use client";

import { useState, type FormEvent } from "react";
import { cn } from "@/shared/lib/cn";

/** 기간 입력. 입력 중인 날짜는 지역 상태이고 조회를 눌러야 적용한다. 적용된 기간이 바뀌면 key로 다시 만든다. */
export function PeriodForm({
  appliedFrom,
  appliedTo,
  loading,
  className,
  onApply,
}: {
  appliedFrom: string;
  appliedTo: string;
  loading: boolean;
  className?: string;
  onApply: (from: string, to: string) => void;
}) {
  const [from, setFrom] = useState(appliedFrom);
  const [to, setTo] = useState(appliedTo);
  const invalid = Boolean(from && to && from > to);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!from || !to || invalid) return;
    onApply(from, to);
  }

  return (
    <form
      className={cn("flex items-center gap-2", className)}
      onSubmit={submit}
    >
      <span className="text-xs font-semibold text-foreground-subtle max-lg:sr-only">
        기간
      </span>
      <div
        className={cn(
          "flex h-8 items-center gap-1 rounded-md border bg-white px-2 text-sm max-lg:h-11 max-lg:min-w-0 max-lg:flex-1 max-lg:text-base",
          invalid ? "border-destructive" : "border-input",
        )}
      >
        <input
          aria-label="시작일"
          aria-invalid={invalid || undefined}
          className="w-[7.5rem] bg-transparent tabular-nums outline-none max-lg:w-full max-lg:min-w-0"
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
          aria-invalid={invalid || undefined}
          className="w-[7.5rem] bg-transparent tabular-nums outline-none max-lg:w-full max-lg:min-w-0"
          min={from || undefined}
          type="date"
          value={to}
          onChange={(event) => setTo(event.target.value)}
        />
      </div>
      <button
        className="h-8 shrink-0 rounded-md bg-primary px-4 text-xs font-semibold text-white disabled:opacity-60 max-lg:h-11 max-lg:text-sm"
        disabled={
          loading ||
          invalid ||
          !from ||
          !to ||
          (from === appliedFrom && to === appliedTo)
        }
        type="submit"
      >
        조회
      </button>
    </form>
  );
}
