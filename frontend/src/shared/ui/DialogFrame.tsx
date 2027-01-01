"use client";

import { useState, type ReactNode, type Ref } from "react";
import { XIcon } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { cardClassName, CardHint } from "@/shared/ui/CardFields";
import { InlineError } from "@/shared/ui/InlineError";
import { Button } from "@/shared/ui/primitives/button";
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  useClearEnteredOnUnmount,
  useDialogBack,
} from "@/shared/ui/primitives/dialog";

export type DialogFact = {
  label: string;
  value: ReactNode;
  tone?: "default" | "good" | "warning" | "bad";
};

const FACT_TONES = {
  default: "text-foreground",
  good: "text-primary-strong",
  warning: "text-[#7a4300]",
  bad: "text-destructive",
} as const;

export type DialogFrameLayoutProps = {
  title: string;
  /** What the window is about, beside the title. */
  context?: ReactNode;
  /** A short form of `context` for the top line of a full screen on phones. */
  phoneContext?: ReactNode;
  /** For screen readers, when `context` does not say what the window does. */
  description?: string;
  /** Values to read while filling it in, on a card that does not scroll away. */
  facts?: DialogFact[];
  /** Choices between parts of the content, on a line that does not scroll away. */
  tabs?: ReactNode;
  /** Below 1024px it fills the screen, with `‹` back to the screen named here. A sheet without it. */
  phoneBack?: string;
  saving?: boolean;
  /** Beside the buttons, so that it is seen where the save was pressed. */
  error?: ReactNode;
  /** One line beside the buttons. */
  note?: ReactNode;
  /** `취소` beside `actions`, `닫기` alone, `돌아가기` on an inner step. */
  closeLabel?: string;
  actions?: ReactNode;
  /** Picking in it already goes on: no line of buttons, ✕ closes it. */
  picking?: boolean;
  children?: ReactNode;
};

type DialogWindowProps = Pick<
  DialogFrameLayoutProps,
  "title" | "context" | "phoneContext" | "description" | "phoneBack" | "saving"
> & {
  /** A `max-w-*` class. */
  width?: string;
  /** Asks before dropping what was entered. */
  form?: boolean;
  /** Where the focus goes afterwards. What had it before the window opened, by default. */
  returnFocus?: HTMLElement | null | (() => void);
  onClose: () => void;
  onDiscard?: () => void;
  /** On an inner step: where back leads instead of closing the window. */
  onStepBack?: () => void;
  ref?: Ref<HTMLDivElement>;
};

/**
 * The window of the app: one line of title, the content on white cards, one line of buttons. Use it
 * for anything that asks, tells or takes a form. Screens with a layout of their own (photos, maps,
 * print) use `DialogContent` directly.
 *
 * The content is made of `CardFields`, `DialogCard`, `DialogList` and `DialogTable`, under a
 * `DialogSection` title where one is needed, with `DialogNotice` between them. The space between
 * them comes from here.
 *
 * Put the submit button in `actions` and join it to the form with `form={id}`.
 */
export function DialogFrame({
  width,
  form,
  returnFocus,
  onClose,
  onDiscard,
  onStepBack,
  ref,
  ...layout
}: DialogFrameLayoutProps & DialogWindowProps) {
  const { title, context, phoneContext, description, phoneBack, saving } =
    layout;
  return (
    <DialogWindow
      {...{ title, context, phoneContext, description }}
      {...{ phoneBack, saving }}
      {...{ width, form, returnFocus, onClose, onDiscard, onStepBack, ref }}
    >
      <DialogFrameLayout {...layout} />
    </DialogWindow>
  );
}

/**
 * `DialogFrame` without its inside, for a window whose steps are forms with a state of their own:
 * each step draws a `DialogFrameLayout`, and the window stays when the step changes.
 */
export function DialogWindow({
  title,
  context,
  phoneContext,
  description,
  phoneBack,
  saving,
  width = "max-w-xl",
  form = false,
  returnFocus,
  onClose,
  onDiscard,
  onStepBack,
  ref,
  children,
}: DialogWindowProps & { children: ReactNode }) {
  const [opener] = useState(() =>
    typeof document !== "undefined" &&
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null,
  );
  return (
    <Dialog
      open
      saving={saving}
      confirmDiscard={form}
      onDiscard={onDiscard}
      onStepBack={onStepBack}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        ref={ref}
        className={cn(
          "flex max-h-[calc(100dvh-2rem)] flex-col overflow-hidden rounded-md bg-panel",
          width,
        )}
        {...(phoneBack
          ? {
              phoneScreen: {
                title,
                back: phoneBack,
                // The title keeps its width; the context takes what is left.
                className:
                  "h-11 border-b-0 bg-panel [&>p]:flex-[0_1_auto] [&>p]:text-[15px]",
                action: phoneContext && (
                  <span className="mr-2.5 min-w-0 flex-1 truncate text-right text-[13px] text-label">
                    {phoneContext}
                  </span>
                ),
              },
            }
          : { phoneSheet: { title } })}
        {...(context || description ? {} : { "aria-describedby": undefined })}
        showCloseButton={false}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (typeof returnFocus === "function") returnFocus();
          else if (returnFocus !== undefined) {
            if (returnFocus?.isConnected) returnFocus.focus();
          } else if (
            // Not when the focus already went on, such as into a window opened from this one.
            document.activeElement === document.body &&
            opener?.isConnected
          )
            opener.focus();
        }}
      >
        {children}
      </DialogContent>
    </Dialog>
  );
}

/** The inside of a `DialogFrame`. On its own only in a `DialogWindow`. */
export function DialogFrameLayout({
  title,
  context,
  phoneContext,
  description,
  facts,
  tabs,
  saving = false,
  error,
  note,
  closeLabel,
  actions,
  picking = false,
  children,
}: DialogFrameLayoutProps) {
  const { goBack, inner } = useDialogBack();
  useClearEnteredOnUnmount();
  return (
    <>
      <header
        className={cn(
          "flex min-h-11 shrink-0 items-center gap-2 pr-3 pl-[19px] max-lg:min-h-0 max-lg:px-4 max-lg:pb-2",
          (!context || phoneContext) && "max-lg:hidden",
        )}
      >
        <DialogTitle className="shrink-0 text-[15px] font-bold text-foreground max-lg:hidden">
          {title}
        </DialogTitle>
        {context ? (
          <DialogDescription className="min-w-0 flex-1 text-[13px] text-label max-lg:text-sm">
            {context}
          </DialogDescription>
        ) : (
          <span className="flex-1" />
        )}
        <DialogClose
          className="flex size-8 shrink-0 items-center justify-center rounded-sm text-foreground-subtle hover:bg-track focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50 max-lg:hidden"
          disabled={saving}
        >
          <XIcon className="size-4" aria-hidden="true" />
          <span className="sr-only">창 닫기</span>
        </DialogClose>
      </header>
      {description && !context ? (
        <DialogDescription className="sr-only">{description}</DialogDescription>
      ) : null}
      {facts?.length ? (
        <div className="shrink-0 px-4 pt-px pb-3 max-lg:px-3 max-lg:pb-2.5">
          <DialogFacts facts={facts} />
        </div>
      ) : null}
      {tabs ? (
        <div className="flex shrink-0 px-4 pb-2.5 max-lg:px-3 max-lg:[&_button]:h-9 max-lg:[&_button]:text-sm">
          {tabs}
        </div>
      ) : null}
      <div
        data-slot="dialog-frame-body"
        className={cn(
          // A pixel of room for the outline of the first and the last card.
          "min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-px max-lg:px-3",
          "space-y-3 max-lg:space-y-2.5 [&_:is(form,fieldset)]:space-y-3 max-lg:[&_:is(form,fieldset)]:space-y-2.5",
          !actions && "max-lg:pb-[max(0.75rem,env(safe-area-inset-bottom))]",
          picking && "lg:pb-4",
        )}
      >
        {children}
      </div>
      {error ? (
        <InlineError className="mx-4 mt-3 shrink-0 rounded-sm max-lg:mx-3">
          {error}
        </InlineError>
      ) : null}
      {note ? (
        <p className="mt-2.5 shrink-0 border-t border-border-subtle px-4 pt-2 text-sm text-label lg:hidden">
          {note}
        </p>
      ) : null}
      <DialogActions
        flush
        className={cn(
          "flex shrink-0 items-center justify-end gap-1 px-4 pt-3.5 pb-4 max-lg:bg-panel! max-lg:px-3! [&>button]:rounded-sm lg:[&>button]:h-10 lg:[&>button]:text-[15px] lg:[&>button+button+button]:ml-1",
          note && "max-lg:border-t-0! max-lg:pt-2!",
          // Phones have `‹` or ✕ at the top.
          !actions && "max-lg:hidden!",
          picking && "hidden",
        )}
      >
        {note ? (
          <p className="mr-auto min-w-0 pl-3 text-[13px] text-label max-lg:hidden">
            {note}
          </p>
        ) : null}
        <Button
          // Alone it is the button of the window, not the one beside it.
          variant={actions ? "ghost" : "outline"}
          className={cn("max-lg:hidden", actions && "hover:bg-track")}
          disabled={saving}
          onClick={goBack}
        >
          {closeLabel ?? (inner ? "돌아가기" : actions ? "취소" : "닫기")}
        </Button>
        {actions}
      </DialogActions>
    </>
  );
}

/** Values side by side on a card, each under its name. */
export function DialogFacts({ facts }: { facts: DialogFact[] }) {
  return (
    <FactCard>
      {facts.map(({ label, value, tone }) => (
        <FactItem key={label} label={label} tone={tone}>
          {value}
        </FactItem>
      ))}
    </FactCard>
  );
}

/** The card of `FactItem`s, for values that are not a plain list. */
export function FactCard({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    // Cuts off the rule before the first value of each line.
    <div className={cn(cardClassName, "overflow-hidden py-2", className)}>
      <dl className="-ml-px flex flex-wrap gap-y-2">{children}</dl>
    </div>
  );
}

export function FactItem({
  label,
  tone = "default",
  wide = false,
  children,
}: {
  label: ReactNode;
  tone?: DialogFact["tone"];
  /** A line of its own: written text. */
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "max-w-full min-w-24 flex-auto border-l border-track px-3.5",
        wide && "basis-full",
      )}
    >
      <dt className="text-[12.5px] leading-[17px] text-label">{label}</dt>
      <dd
        className={cn(
          "text-[15px] leading-[21px] font-semibold break-words tabular-nums",
          FACT_TONES[tone],
        )}
      >
        {children}
      </dd>
    </div>
  );
}

/** Cards with a title above them. */
export function DialogSection({
  title,
  action,
  children,
}: {
  title: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section>
      <div className="mb-1 flex min-h-6 items-center justify-between gap-2 pr-1 pl-3">
        <h3 className="min-w-0 text-[13px] font-semibold text-[#4a564e] max-lg:text-sm">
          {title}
        </h3>
        {action}
      </div>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

const NOTICE_TONES = {
  good: "bg-success-soft text-[#125f2b]",
  info: "bg-info-soft text-info",
  warning: "bg-warning-soft text-[#7a4300]",
  bad: "bg-destructive-soft text-destructive",
} as const;

/** One or two sentences between the cards. Coloured only when they must not be missed. */
export function DialogNotice({
  tone = "plain",
  children,
}: {
  tone?: "plain" | keyof typeof NOTICE_TONES;
  children: ReactNode;
}) {
  if (tone === "plain")
    return (
      <CardHint as="div" className="mt-0">
        {children}
      </CardHint>
    );
  return (
    <div
      className={cn(
        "rounded-sm px-3 py-2 text-[13px] leading-[19px] break-keep max-lg:text-sm",
        NOTICE_TONES[tone],
      )}
    >
      {children}
    </div>
  );
}

/** A card of text or of choices: anything that is neither fields, a list nor a table. */
export function DialogCard({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn(cardClassName, "px-3 py-2.5 text-sm", className)}>
      {children}
    </div>
  );
}

/** Things one below the other on a card. The children are `<li>`s. */
export function DialogList({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <ul
      className={cn(
        cardClassName,
        "px-3 text-sm [&>li]:py-2 [&>li+li]:border-t [&>li+li]:border-track",
        className,
      )}
    >
      {children}
    </ul>
  );
}

/** A table on a card. Cells take `text-right` and the like. */
export function DialogTable({
  className,
  footer,
  children,
}: {
  className?: string;
  /** A last line below the rows, such as a button that adds one. */
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div data-slot="dialog-table" className={cn(cardClassName, "min-w-0")}>
      <div className="overflow-x-auto">
        <table
          className={cn(
            "w-full border-collapse text-left text-sm [&_:is(td,th)]:px-2.5 [&_:is(td,th):first-child]:pl-3 [&_:is(td,th):last-child]:pr-3 [&_tbody_:is(td,th)]:h-9.5 [&_tbody_:is(td,th)]:tabular-nums [&_tbody_tr+tr]:border-t [&_tbody_tr+tr]:border-track [&_thead_:is(td,th)]:h-8 [&_thead_:is(td,th)]:border-b [&_thead_:is(td,th)]:border-track [&_thead_:is(td,th)]:text-[12.5px] [&_thead_:is(td,th)]:font-medium [&_thead_:is(td,th)]:whitespace-nowrap [&_thead_:is(td,th)]:text-label",
            className,
          )}
        >
          {children}
        </table>
      </div>
      {footer ? (
        <div className="flex min-h-10 items-center gap-2 border-t border-track px-1">
          {footer}
        </div>
      ) : null}
    </div>
  );
}

/** While something the window needs is loading, or could not be loaded. */
export function DialogStatus({
  title,
  loading,
  error,
  onRetry,
  onClose,
}: {
  title: string;
  loading: string;
  error?: ReactNode;
  onRetry: () => void;
  onClose: () => void;
}) {
  return (
    <DialogFrame
      title={title}
      width="max-w-sm"
      error={error}
      actions={error ? <Button onClick={onRetry}>다시 시도</Button> : undefined}
      closeLabel="닫기"
      onClose={onClose}
    >
      {error ? null : (
        <p role="status" className="px-3 text-sm text-foreground-subtle">
          {loading}
        </p>
      )}
    </DialogFrame>
  );
}
