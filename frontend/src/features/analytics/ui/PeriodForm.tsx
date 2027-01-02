"use client";

import { useState, type FormEvent } from "react";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/primitives/button";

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
      <span className="text-meta text-muted-foreground">기간</span>
      <div
        className={cn(
          "flex h-8 items-center gap-1 rounded-md border bg-white px-2 text-sm",
          invalid ? "border-destructive" : "border-input",
        )}
      >
        <input
          aria-label="시작일"
          aria-invalid={invalid || undefined}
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
          aria-invalid={invalid || undefined}
          className="w-[7.5rem] bg-transparent tabular-nums outline-none"
          min={from || undefined}
          type="date"
          value={to}
          onChange={(event) => setTo(event.target.value)}
        />
      </div>
      <Button
        disabled={
          loading ||
          invalid ||
          !from ||
          !to ||
          (from === appliedFrom && to === appliedTo)
        }
        size="sm"
        type="submit"
        variant="outline"
      >
        조회
      </Button>
    </form>
  );
}
