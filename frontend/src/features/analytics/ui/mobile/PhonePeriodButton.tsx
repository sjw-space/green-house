import type { ReactNode } from "react";

/** The period on show; pressing it opens the conditions. */
export function PhonePeriodButton({
  from,
  to,
  note,
  onClick,
}: {
  from: string;
  to: string;
  note?: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="flex h-11 w-full items-center gap-1.5 rounded-sm border border-input bg-white px-3 text-left active:bg-panel"
      onClick={onClick}
    >
      <span className="min-w-0 flex-1 truncate text-base tabular-nums">
        {from ? `${from.slice(2)} ~ ${to.slice(2)}` : "조회 조건"}
        {note ? (
          <span className="text-sm text-muted-foreground"> · {note}</span>
        ) : null}
      </span>
      <span className="shrink-0 text-[0.9375rem] font-semibold text-primary-strong">
        조건 변경
      </span>
    </button>
  );
}
