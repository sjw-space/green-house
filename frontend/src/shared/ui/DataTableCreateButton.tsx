import type { ComponentProps } from "react";
import { cn } from "@/shared/lib/cn";

export function DataTableCreateButton({
  children,
  className,
  ...props
}: Omit<ComponentProps<"button">, "type">) {
  return (
    <button
      {...props}
      className={cn(
        "inline-flex h-8 shrink-0 items-center rounded-sm bg-primary px-3 text-sm whitespace-nowrap text-white hover:bg-primary-strong disabled:opacity-60 max-lg:h-9",
        className,
      )}
      type="button"
    >
      {children}
    </button>
  );
}
