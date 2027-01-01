import type { ReactNode } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/shared/lib/cn";

/**
 * Only what is left to do has a colour: blue waits for the next step, orange needs a decision, red
 * is a problem. Finished (green) and cancelled (gray) are plain text.
 */
const statusBadgeVariants = cva(
  "inline-flex shrink-0 items-center rounded-sm whitespace-nowrap",
  {
    variants: {
      tone: {
        blue: "bg-info-soft font-semibold text-info",
        green: "text-foreground-subtle",
        orange: "bg-warning-soft font-semibold text-warning",
        red: "bg-destructive-soft font-semibold text-destructive",
        gray: "text-muted-foreground",
      },
      size: {
        default: "px-2 py-1 text-[11px] lg:px-1.5 lg:py-0.5 lg:text-meta",
        compact: "px-1.5 py-0.5 text-[10px] lg:px-1 lg:py-0 lg:text-meta",
      },
    },
    compoundVariants: [
      { tone: ["green", "gray"], className: "px-0 lg:px-0" },
      { tone: ["green", "gray"], size: "default", className: "lg:text-sm" },
    ],
    defaultVariants: { size: "default" },
  },
);

export type StatusBadgeTone = NonNullable<
  VariantProps<typeof statusBadgeVariants>["tone"]
>;
export type StatusBadgeSize = NonNullable<
  VariantProps<typeof statusBadgeVariants>["size"]
>;

export function StatusBadge({
  children,
  className,
  size,
  tone,
}: {
  children: ReactNode;
  className?: string;
  size?: StatusBadgeSize;
  tone: StatusBadgeTone;
}) {
  return (
    <span
      data-slot="status-badge"
      className={cn(statusBadgeVariants({ tone, size }), className)}
    >
      {children}
    </span>
  );
}
