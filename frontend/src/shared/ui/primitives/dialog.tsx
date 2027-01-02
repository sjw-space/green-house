"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ChevronLeft, XIcon } from "lucide-react";
import { MOBILE_LAYOUT_QUERY } from "@/shared/config/mobileLayout";
import { cn } from "@/shared/lib/cn";
import { useBackLayer } from "@/shared/lib/useBackLayer";
import { ConfirmContext, DISCARD_DRAFT_CONFIRM } from "@/shared/ui/confirm";
import { openSelect } from "@/shared/ui/primitives/native-select";
import { OutsideCardFields } from "@/shared/ui/CardFields";

type DialogControls = {
  /** Something was entered in the window. */
  markEntered: () => void;
  /** What was entered is saved or gone. */
  clearEntered: () => void;
  /** Closes it the way a back press does: waits for a save, asks before dropping input. */
  requestClose: () => void;
  /** True while a click beside the window must not close it: saving, or something was entered. */
  holdsInput: () => boolean;
  saving: boolean;
  /** `requestClose` goes back a step instead of closing the window. */
  inner: boolean;
};

const DialogControlsContext = React.createContext<DialogControls>({
  markEntered: () => {},
  clearEntered: () => {},
  requestClose: () => {},
  holdsInput: () => false,
  saving: false,
  inner: false,
});

/** The name of the window around this one: what `‹` of a window opened inside it says. */
const PhoneWindowNameContext = React.createContext<string | null>(null);

/**
 * Every way out goes through one place: ✕, Escape, a click beside the window, `DialogClose`, and on
 * phones a back press. It waits for a save, asks before dropping input, then calls
 * `onOpenChange(false)`.
 */
function Dialog({
  backLayer = true,
  saving = false,
  confirmDiscard = false,
  onDiscard,
  onStepBack,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Root> & {
  /** False when the open state is in the URL, so back already closes it. */
  backLayer?: boolean;
  /** The window stays open until the save ends. */
  saving?: boolean;
  /**
   * For forms: asks before dropping what was entered, and a click beside the window no longer
   * closes it on wide screens. Leave it out when `onOpenChange` already asks.
   */
  confirmDiscard?: boolean;
  /** Clears input that outlives the window, once the person agreed to drop it. */
  onDiscard?: () => void;
  /** On an inner step: where a back press and `‹` go instead of closing the window. */
  onStepBack?: () => void;
}) {
  const open = props.open === true;
  const confirm = React.useContext(ConfirmContext);
  const entered = React.useRef(false);
  const markEntered = React.useCallback(() => {
    entered.current = true;
  }, []);

  const clearEntered = React.useCallback(() => {
    entered.current = false;
  }, []);

  React.useEffect(clearEntered, [open, clearEntered]);

  const holdsInput = () => saving || (confirmDiscard && entered.current);

  async function requestClose(step = true) {
    if (saving) return;
    if (confirmDiscard && entered.current && confirm) {
      if (!(await confirm(DISCARD_DRAFT_CONFIRM))) return;
      onDiscard?.();
    }
    if (step && onStepBack) onStepBack();
    else props.onOpenChange?.(false);
  }
  useBackLayer(backLayer && open, requestClose);

  return (
    <DialogControlsContext
      value={{
        markEntered,
        clearEntered,
        requestClose: () => void requestClose(),
        holdsInput,
        saving,
        inner: onStepBack != null,
      }}
    >
      <DialogPrimitive.Root
        {...props}
        onOpenChange={(next) => {
          if (next) props.onOpenChange?.(true);
          // Escape and ✕ leave the window even from an inner step.
          else void requestClose(false);
        }}
      />
    </DialogControlsContext>
  );
}

type PhoneScreen = {
  title: React.ReactNode;
  /** The screen `‹` returns to. Inside another window, that window's name by default. */
  back?: string;
  /** For a step inside the window; closes the window by default. */
  onBack?: () => void;
  /** At the right end of the bar. */
  action?: React.ReactNode;
  className?: string;
};

type PhoneSheet = { title: React.ReactNode };

/** The top line of a full-screen window on phones: the same line as `‹ 목록` of a detail. */
function PhoneScreenBar({
  title,
  back,
  onBack,
  action,
  className,
}: PhoneScreen) {
  const { requestClose, saving } = React.useContext(DialogControlsContext);
  const parentName = React.useContext(PhoneWindowNameContext);
  return (
    <div
      data-slot="phone-screen-bar"
      className={cn(
        "flex h-12 shrink-0 items-center gap-1 border-b border-border bg-white px-1.5 text-foreground lg:hidden print:hidden",
        className,
      )}
    >
      <button
        type="button"
        className="flex h-11 shrink-0 items-center gap-0.5 rounded-sm pr-2 pl-1 text-[0.9375rem] text-foreground-subtle focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50"
        disabled={saving}
        onClick={onBack ?? requestClose}
      >
        <ChevronLeft
          className="size-[22px]"
          strokeWidth={2}
          aria-hidden="true"
        />
        {back ?? parentName ?? "뒤로"}
      </button>
      <p className="min-w-0 flex-1 truncate text-base font-semibold">{title}</p>
      {action}
    </div>
  );
}

/** The top line of a bottom sheet: its title and ✕. */
function PhoneSheetBar({ children }: { children: React.ReactNode }) {
  const { requestClose, saving } = React.useContext(DialogControlsContext);
  return (
    <div
      data-slot="phone-sheet-bar"
      className="flex h-12 shrink-0 items-center gap-2 border-b border-border pr-0.5 pl-4 lg:hidden"
    >
      <div className="min-w-0 flex-1 text-[0.9375rem] font-semibold text-foreground">
        {children}
      </div>
      <button
        type="button"
        aria-label="닫기"
        className="flex size-11 shrink-0 items-center justify-center rounded-md text-foreground-subtle focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50"
        disabled={saving}
        onClick={requestClose}
      >
        <XIcon size={20} aria-hidden="true" />
      </button>
    </div>
  );
}

/**
 * On phones a tap beside the window closes it like a back press does. On wide screens it closes a
 * window that has nothing to lose, and does nothing otherwise.
 */
function useOutsidePress(
  onInteractOutside: React.ComponentProps<
    typeof DialogPrimitive.Content
  >["onInteractOutside"],
): NonNullable<typeof onInteractOutside> {
  const { requestClose, holdsInput } = React.useContext(DialogControlsContext);
  return (event) => {
    onInteractOutside?.(event);
    if (event.defaultPrevented) return;
    if (window.matchMedia(MOBILE_LAYOUT_QUERY).matches) {
      event.preventDefault();
      requestClose();
    } else if (holdsInput()) event.preventDefault();
  };
}

/** For a button that does what a back press does: on an inner step it goes back a step. */
function useDialogBack() {
  const { requestClose, inner } = React.useContext(DialogControlsContext);
  return { goBack: requestClose, inner };
}

/** For the form of one step: when it goes, a form that follows it in the window starts clean. */
function useClearEnteredOnUnmount() {
  const { clearEntered } = React.useContext(DialogControlsContext);
  React.useEffect(() => clearEntered, [clearEntered]);
}

/** For input that is not typed, such as a place picked on a map: closing then asks first too. */
function useMarkEntered() {
  return React.useContext(DialogControlsContext).markEntered;
}

const DialogClose = DialogPrimitive.Close;
const DialogTrigger = DialogPrimitive.Trigger;

/** The window a popover belongs to, so that it is drawn in it. See `PopoverContent`. */
const DialogElementContext = React.createContext<HTMLElement | null>(null);

/**
 * A window has one of three shapes on phones (below 1024px):
 * - `phoneScreen`: the whole screen, left with `‹ previous screen`. For several fields, or for
 *   picking from a list or map.
 * - `phoneSheet`: a sheet at the bottom, closed with ✕. For one choice or one or two fields.
 * - neither: a box in the middle, for a yes/no question only.
 *
 * Both draw their own top line on phones, so hide the wide layout's title and close buttons there
 * (`max-lg:hidden`), and put the content in `DialogBody` and the buttons in `DialogActions`.
 */
function DialogContent({
  children,
  className,
  overlayClassName,
  phoneScreen,
  phoneSheet,
  showCloseButton = true,
  onInput,
  onClick,
  onInteractOutside,
  onEscapeKeyDown,
  ref,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  overlayClassName?: string;
  phoneScreen?: PhoneScreen;
  phoneSheet?: PhoneSheet;
  showCloseButton?: boolean;
}) {
  const { markEntered } = React.useContext(DialogControlsContext);
  const parentName = React.useContext(PhoneWindowNameContext);
  const phoneTitle = (phoneScreen ?? phoneSheet)?.title;
  const [element, setElement] = React.useState<HTMLElement | null>(null);
  const handleInteractOutside = useOutsidePress(onInteractOutside);

  // Escape and a press beside the window close the open list of a select first, and only that. The
  // browser does it, if Radix does not get the key: it listens on the document, so this stops it one
  // step before. Radix hears of a press only after the list is gone, so this notes it at the start.
  const pressClosesList = React.useRef(false);
  React.useEffect(() => {
    if (!element) return;
    const notePress = () => {
      pressClosesList.current = openSelect(element) != null;
    };
    const keepFromWindow = (event: KeyboardEvent) => {
      if (event.key === "Escape" && openSelect(element))
        event.stopPropagation();
    };
    window.addEventListener("keydown", keepFromWindow, true);
    window.addEventListener("pointerdown", notePress, true);
    return () => {
      window.removeEventListener("keydown", keepFromWindow, true);
      window.removeEventListener("pointerdown", notePress, true);
    };
  }, [element]);

  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay
        data-slot="dialog-overlay"
        className={cn("fixed inset-0 z-[1000] bg-black/40", overlayClassName)}
      />
      <DialogPrimitive.Content
        ref={(node) => {
          setElement(node);
          if (typeof ref === "function") ref(node);
          else if (ref) ref.current = node;
        }}
        data-slot="dialog-content"
        className={cn(
          // Centred by margins. Under `translate` the fixed menus of `react-select` would be placed
          // from this window, not the screen. The same z-index as the overlay: a window opened later
          // comes later in the body, so it covers the ones before it without a number of its own.
          "fixed inset-0 z-[1000] m-auto h-fit w-[calc(100%-2rem)] bg-white shadow-xl focus:outline-none",
          className,
          (phoneScreen || phoneSheet) &&
            "max-lg:flex max-lg:w-full max-lg:max-w-none max-lg:flex-col max-lg:overflow-hidden max-lg:border-0 max-lg:p-0",
          phoneScreen &&
            "max-lg:inset-0 max-lg:h-dvh max-lg:max-h-dvh max-lg:rounded-none max-lg:shadow-none",
          phoneSheet &&
            "max-lg:inset-x-0 max-lg:top-auto max-lg:bottom-0 max-lg:max-h-[90dvh] max-lg:rounded-t-sm max-lg:rounded-b-none max-lg:shadow-[0_-8px_30px_rgba(0,0,0,0.2)]",
        )}
        onInteractOutside={(event) => {
          if (pressClosesList.current) event.preventDefault();
          handleInteractOutside(event);
        }}
        onEscapeKeyDown={(event) => {
          // Radix's popover does not share its stack of layers with the dialog, so both hear the
          // key. The first press closes only the popover.
          if (element?.querySelector("[data-popover][data-state='open']")) {
            event.preventDefault();
            return;
          }
          onEscapeKeyDown?.(event);
        }}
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
        {phoneScreen ? <PhoneScreenBar {...phoneScreen} /> : null}
        {phoneSheet ? <PhoneSheetBar>{phoneSheet.title}</PhoneSheetBar> : null}
        <PhoneWindowNameContext
          value={typeof phoneTitle === "string" ? phoneTitle : parentName}
        >
          <DialogElementContext value={element}>
            <OutsideCardFields>{children}</OutsideCardFields>
          </DialogElementContext>
        </PhoneWindowNameContext>
        {showCloseButton ? (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            className={cn(
              "absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-md border border-border text-foreground-subtle hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              (phoneScreen || phoneSheet) && "max-lg:hidden",
            )}
          >
            <XIcon className="h-4 w-4" aria-hidden="true" />
            <span className="sr-only">닫기</span>
          </DialogPrimitive.Close>
        ) : null}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

/**
 * The scrolling part of a `phoneScreen` or `phoneSheet` window. Wide layouts do not see it
 * (`display: contents`), so spacing between the children (`space-y-*`) goes here, not on
 * `DialogContent`.
 */
function DialogBody({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-body"
      className={cn(
        "contents max-lg:flex max-lg:min-h-0 max-lg:flex-1 max-lg:flex-col max-lg:overflow-y-auto max-lg:overscroll-contain max-lg:px-4 max-lg:pt-3",
        className,
      )}
      {...props}
    />
  );
}

/**
 * The window's buttons. On phones they stay at the bottom edge at full width; leave the button
 * that only closes out there (`max-lg:hidden`). `flush` when it is outside `DialogBody`.
 */
function DialogActions({
  className,
  flush = false,
  ...props
}: React.ComponentProps<"div"> & { flush?: boolean }) {
  return (
    <div
      data-slot="dialog-actions"
      className={cn(
        className,
        "max-lg:sticky max-lg:bottom-0 max-lg:z-10 max-lg:mt-auto max-lg:flex max-lg:shrink-0 max-lg:flex-nowrap max-lg:items-center max-lg:gap-2 max-lg:border-t max-lg:border-border-subtle max-lg:bg-white max-lg:px-4 max-lg:pt-3 max-lg:pb-[max(0.75rem,env(safe-area-inset-bottom))] max-lg:[&>button]:h-12 max-lg:[&>button]:flex-1 max-lg:[&>button]:text-base",
        !flush && "max-lg:-mx-4",
      )}
      {...props}
    />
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
  DialogActions,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogElementContext,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  PhoneSheetBar,
  useClearEnteredOnUnmount,
  useDialogBack,
  useMarkEntered,
  useOutsidePress,
};
