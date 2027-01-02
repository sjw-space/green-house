"use client";

import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import { CardCell, useInCard } from "@/shared/ui/CardFields";

/**
 * Wraps one control with its visible label. The control is nested inside the
 * label element, so no id wiring is needed for click-to-focus. The label is above the control, or on
 * its left inside `CardFields`.
 */
export function FormField({
  children,
  className,
  hint,
  label,
  labelClassName,
  required = false,
}: {
  children: ReactNode;
  className?: string;
  hint?: ReactNode;
  label: ReactNode;
  labelClassName?: string;
  required?: boolean;
}) {
  const inCard = useInCard();
  const star = required ? (
    <span className="text-destructive" aria-hidden="true">
      {" "}
      *
    </span>
  ) : null;

  if (inCard)
    return (
      <CardCell
        as="label"
        className={className}
        hint={hint}
        label={
          <span className={labelClassName}>
            {label}
            {star}
          </span>
        }
      >
        {children}
      </CardCell>
    );

  return (
    <label
      data-slot="form-field"
      className={cn(
        "flex min-w-0 flex-col gap-1 text-xs font-semibold text-foreground-subtle",
        className,
      )}
    >
      <span className={labelClassName}>
        {label}
        {star}
      </span>
      {children}
      {hint ? (
        <span className="text-[11px] font-normal text-muted-foreground max-lg:text-meta">
          {hint}
        </span>
      ) : null}
    </label>
  );
}
