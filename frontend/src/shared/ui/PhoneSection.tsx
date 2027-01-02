import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

/**
 * A part of a screen below 1024px, edge to edge: its name on a line of its own, and its lines below.
 * A strong rule parts it from the one before.
 */
export function PhoneSection({
  title,
  note,
  action,
  label,
  className,
  children,
}: {
  title: ReactNode;
  /** Right after the name, quieter. */
  note?: ReactNode;
  /** At the right end: a link or a button. */
  action?: ReactNode;
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={label}
      className={cn(
        "border-border-strong bg-white not-first:border-t",
        className,
      )}
    >
      <div className="flex min-h-12 items-center gap-2 border-b border-border px-3 py-1">
        <h2 className="shrink-0 text-base font-semibold">{title}</h2>
        <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground tabular-nums">
          {note}
        </span>
        {action}
      </div>
      {children}
    </section>
  );
}

/** A line with a name and its figure at the end. */
export const phoneFigureClass =
  "flex min-h-11 items-center justify-between gap-3 border-b border-border-subtle px-3 text-[0.9375rem]";
