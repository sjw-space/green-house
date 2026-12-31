"use client";

import * as React from "react";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import { cn } from "@/shared/lib/cn";
import { DialogElementContext } from "@/shared/ui/primitives/dialog";

const ClosePopoverContext = React.createContext<() => void>(() => {});

function Popover({
  open,
  defaultOpen = false,
  onOpenChange,
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Root>) {
  const [ownOpen, setOwnOpen] = React.useState(defaultOpen);
  function change(next: boolean) {
    setOwnOpen(next);
    onOpenChange?.(next);
  }
  return (
    <ClosePopoverContext value={() => change(false)}>
      <PopoverPrimitive.Root
        open={open ?? ownOpen}
        onOpenChange={change}
        {...props}
      />
    </ClosePopoverContext>
  );
}
const PopoverTrigger = PopoverPrimitive.Trigger;

function PopoverContent({
  className,
  sideOffset = 6,
  align = "start",
  container,
  onEscapeKeyDown,
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Content> & {
  /**
   * Where to render the popover instead of the body. Give a scroll area that clips its
   * contents (e.g. `contain: paint`) to keep the popover from covering what sits outside it.
   */
  container?: HTMLElement | null;
}) {
  // Outside its window it could be neither clicked nor focused while the window is open.
  const dialog = React.useContext(DialogElementContext);
  const close = React.useContext(ClosePopoverContext);
  return (
    <PopoverPrimitive.Portal container={container ?? dialog ?? undefined}>
      <PopoverPrimitive.Content
        data-slot="popover-content"
        data-popover=""
        onEscapeKeyDown={(event) => {
          // The dialog already took the key to stay open, so Radix would not close this either.
          if (dialog && event.defaultPrevented) close();
          onEscapeKeyDown?.(event);
        }}
        sideOffset={sideOffset}
        align={align}
        collisionPadding={12}
        collisionBoundary={container ?? undefined}
        className={cn(
          "z-50 w-80 max-w-[calc(100vw-24px)] rounded-md border border-[#c7d0c4] bg-white p-3 text-sm text-foreground shadow-lg outline-none",
          className,
        )}
        {...props}
      />
    </PopoverPrimitive.Portal>
  );
}

export { Popover, PopoverTrigger, PopoverContent };
