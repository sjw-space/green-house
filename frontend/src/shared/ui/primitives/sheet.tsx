"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { cn } from "@/shared/lib/cn";

/**
 * Bottom sheet for phone screens: a Radix dialog fixed to the bottom edge, so focus trapping,
 * Escape and focus return work as in `dialog`. Use with `Dialog`, `DialogTitle`,
 * `DialogDescription` and `DialogClose` from `./dialog`.
 */
function SheetContent({
  children,
  className,
  overlayClassName,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  overlayClassName?: string;
}) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay
        data-slot="sheet-overlay"
        className={cn(
          "fixed inset-0 z-[1000] bg-[#0a1810]/45",
          overlayClassName,
        )}
      />
      <DialogPrimitive.Content
        data-slot="sheet-content"
        className={cn(
          "fixed inset-x-0 bottom-0 z-[1001] flex max-h-[85dvh] flex-col gap-3 overflow-y-auto overscroll-contain rounded-t-lg bg-white px-4 pt-2.5 pb-[max(1.125rem,env(safe-area-inset-bottom))] shadow-[0_-8px_30px_rgba(0,0,0,0.2)] focus:outline-none",
          className,
        )}
        {...props}
      >
        <span
          aria-hidden="true"
          className="mx-auto block h-[5px] w-11 shrink-0 rounded-full bg-[#c9d1c7]"
        />
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export { SheetContent };
