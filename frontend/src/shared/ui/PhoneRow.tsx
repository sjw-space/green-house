import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

/**
 * One line of a list below 1024px, as two lines of text: the name and its state, then what tells it
 * apart and its figure. Only spans, so it can stand in a button.
 */
export function PhoneRow({
  title,
  note,
  status,
  sub,
  value,
  unit,
  muted = false,
  children,
}: {
  title: ReactNode;
  /** Right after the name, quieter. */
  note?: ReactNode;
  status?: ReactNode;
  sub?: ReactNode;
  value?: ReactNode;
  unit?: ReactNode;
  /** Cancelled or not in use. */
  muted?: boolean;
  /** Lines below, for lists that need a third one. */
  children?: ReactNode;
}) {
  const hasValue = value != null && value !== false;
  return (
    <span className={cn("block", muted && "text-muted-foreground")}>
      <span className="flex items-center justify-between gap-2">
        <span
          className={cn(
            "min-w-0 truncate text-base",
            muted ? "font-normal" : "font-semibold",
          )}
        >
          {title}
          {note ? (
            <span className="ml-1.5 text-sm font-normal text-muted-foreground">
              {note}
            </span>
          ) : null}
        </span>
        {status ? (
          <span className="flex shrink-0 items-center gap-1 text-sm text-muted-foreground tabular-nums">
            {status}
          </span>
        ) : null}
      </span>
      {sub || hasValue ? (
        <span className="flex items-baseline justify-between gap-2 text-sm text-muted-foreground tabular-nums">
          <span className="min-w-0 truncate">{sub}</span>
          {hasValue ? (
            <PhoneRowValue unit={unit} muted={muted}>
              {value}
            </PhoneRowValue>
          ) : null}
        </span>
      ) : null}
      {children}
    </span>
  );
}

/** The figure at the end of a line. */
export function PhoneRowValue({
  unit,
  muted = false,
  children,
}: {
  unit?: ReactNode;
  muted?: boolean;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "shrink-0 text-base whitespace-nowrap tabular-nums",
        muted
          ? "font-normal text-muted-foreground"
          : "font-semibold text-foreground",
      )}
    >
      {children}
      {unit ? <span className="text-sm font-normal">{unit}</span> : null}
    </span>
  );
}
