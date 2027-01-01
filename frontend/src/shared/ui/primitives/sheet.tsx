"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { cn } from "@/shared/lib/cn";
import { OutsideCardFields } from "@/shared/ui/CardFields";
import { DialogTitle, PhoneSheetBar, useOutsidePress } from "./dialog";

/**
 * Bottom sheet for screens that exist on phones only: a Radix dialog fixed to the bottom edge, so
 * focus trapping, Escape and focus return work as in `dialog`. It draws the title and ✕. Use with
 * `Dialog` and `DialogDescription`. A window that wide screens have too takes `phoneSheet` of
 * `DialogContent` instead.
 */
function SheetContent({
  children,
  className,
  overlayClassName,
  title,
  onInteractOutside,
  ...props
}: Omit<React.ComponentProps<typeof DialogPrimitive.Content>, "title"> & {
  overlayClassName?: string;
  title: React.ReactNode;
}) {
  const handleInteractOutside = useOutsidePress(onInteractOutside);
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
          "fixed inset-x-0 bottom-0 z-[1000] flex max-h-[90dvh] flex-col rounded-t-sm bg-white shadow-[0_-8px_30px_rgba(0,0,0,0.2)] focus:outline-none",
          className,
        )}
        onInteractOutside={handleInteractOutside}
        {...props}
      >
        <PhoneSheetBar>
          <DialogTitle>{title}</DialogTitle>
        </PhoneSheetBar>
        <div className="flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain px-4 pt-3 pb-[max(1.125rem,env(safe-area-inset-bottom))] *:shrink-0">
          <OutsideCardFields>{children}</OutsideCardFields>
        </div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

/** The sheet's buttons: they stay at the bottom edge while a tall sheet scrolls. */
function SheetActions({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-actions"
      className={cn(
        // The sheet scrolls with a bottom padding: reach over it to the real edge.
        "sticky -bottom-(--edge) z-10 -mx-4 -mb-(--edge) border-t border-border-subtle bg-white px-4 pt-3 pb-(--edge) [--edge:max(1.125rem,env(safe-area-inset-bottom))]",
        className,
      )}
      {...props}
    />
  );
}

export { SheetActions, SheetContent };
