"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { XIcon } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { useBackLayer } from "@/shared/lib/useBackLayer";
import { ConfirmContext, DISCARD_DRAFT_CONFIRM } from "@/shared/ui/confirm";

/** Tells the nearest `Dialog` that the person entered something in it. */
const DialogEntryContext = React.createContext<() => void>(() => {});

/** On phones a back press closes it like ✕ does, through `onOpenChange(false)`. */
function Dialog({
  backLayer = true,
  saving = false,
  confirmDiscard = false,
  onDiscard,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Root> & {
  /** False when the open state is in the URL, so back already closes it. */
  backLayer?: boolean;
  /** A back press waits for the save. Not needed when `onOpenChange` already refuses. */
  saving?: boolean;
  /**
   * For forms: a back press asks before dropping what was entered. Leave it out when
   * `onOpenChange` already asks.
   */
  confirmDiscard?: boolean;
  /** Clears input that outlives the window, once the person agreed to drop it. */
  onDiscard?: () => void;
}) {
  const open = props.open === true;
  const confirm = React.useContext(ConfirmContext);
  const entered = React.useRef(false);
  const markEntered = React.useCallback(() => {
    entered.current = true;
  }, []);

  React.useEffect(() => {
    entered.current = false;
  }, [open, confirmDiscard]);

  useBackLayer(backLayer && open, async () => {
    if (saving) return;
    if (confirmDiscard && entered.current && confirm) {
      if (!(await confirm(DISCARD_DRAFT_CONFIRM))) return;
      onDiscard?.();
    }
    props.onOpenChange?.(false);
  });
  return (
    <DialogEntryContext value={markEntered}>
      <DialogPrimitive.Root {...props} />
    </DialogEntryContext>
  );
}

const DialogClose = DialogPrimitive.Close;
const DialogTrigger = DialogPrimitive.Trigger;

function DialogContent({
  children,
  className,
  overlayClassName,
  showCloseButton = true,
  onInput,
  onClick,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  overlayClassName?: string;
  showCloseButton?: boolean;
}) {
  const markEntered = React.useContext(DialogEntryContext);
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay
        data-slot="dialog-overlay"
        className={cn("fixed inset-0 z-[1000] bg-black/40", overlayClassName)}
      />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        className={cn(
          "fixed top-1/2 left-1/2 z-[1001] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 bg-white shadow-xl focus:outline-none",
          className,
        )}
        onInput={(event) => {
          markEntered();
          onInput?.(event);
        }}
        onClick={(event) => {
          // Choices of `react-select`, which do not come as input events.
          if (
            event.target instanceof Element &&
            event.target.closest('[role="option"]')
          )
            markEntered();
          onClick?.(event);
        }}
        {...props}
      >
        {children}
        {showCloseButton ? (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            className="absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-md border border-border text-foreground-subtle hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <XIcon className="h-4 w-4" aria-hidden="true" />
            <span className="sr-only">닫기</span>
          </DialogPrimitive.Close>
        ) : null}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-1 pr-10", className)}
      {...props}
    />
  );
}

function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn("flex flex-wrap justify-end gap-2", className)}
      {...props}
    />
  );
}

function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn(className)}
      {...props}
    />
  );
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn(className)}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
};
