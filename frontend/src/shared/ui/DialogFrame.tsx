"use client";

import { useState, type ReactNode, type Ref } from "react";
import { XIcon } from "lucide-react";
import { cn } from "@/shared/lib/cn";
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
  warning: "text-warning",
  bad: "text-destructive",
} as const;

export type DialogFrameLayoutProps = {
  title: string;
  /** What the window is about, beside the title: a name or a number. Cut off when too long. */
  context?: ReactNode;
  /** A short form of `context` for the top line of a full screen on phones. */
  phoneContext?: ReactNode;
  /** For screen readers, when `context` does not say what the window does. */
  description?: string;
  /** Values to read while filling it in, on a line that does not scroll away. */
  facts?: DialogFact[];
  /** One sentence about what the window does, above the content. */
  intro?: ReactNode;
  /** Folder tabs between parts of the content, or a search, on a line that does not scroll away. */
  tabs?: ReactNode;
  /** Below 1024px it fills the screen, with `‹` back to the screen named here. A sheet without it. */
  phoneBack?: string;
  saving?: boolean;
  /** Why it cannot be closed yet, when that is not a save. Null leaves `note` in its place. */
  savingNote?: string | null;
  /** Above the buttons, so that it is seen where the save was pressed. */
  error?: ReactNode;
  /** One line beside the buttons. */
  note?: ReactNode;
  /** `취소` beside `actions`, `닫기` alone, `돌아가기` on an inner step. */
  closeLabel?: string;
  actions?: ReactNode;
  /** Picking in it already goes on: no line of buttons, ✕ closes it. */
  picking?: boolean;
  /** The content fills the window and has its own spaces and scrolling: columns side by side. */
  fill?: boolean;
  children?: ReactNode;
};

/** Of `phoneScreen`. The title keeps its width; the context takes what is left. */
export const phoneScreenBarClassName = "[&>p]:flex-[0_1_auto]";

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
  /** A press beside it does nothing. */
  holdOpen?: boolean;
  ref?: Ref<HTMLDivElement>;
};

/**
 * The window of the app: one line of title, the content, one line of buttons. Only what one fills in
 * or presses has a frame. Use it for anything that asks, tells or takes a form. Screens with a layout of their own (photos, maps,
 * print) use `DialogContent` directly.
 *
 * The content is made of `CardFields`, `DialogList` and `DialogTable`, under a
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
  holdOpen,
  ref,
  ...layout
}: DialogFrameLayoutProps & DialogWindowProps) {
  const { title, context, phoneContext, description, phoneBack, saving } =
    layout;
  return (
    <DialogWindow
      {...{ title, context, phoneContext, description }}
      {...{ phoneBack, saving }}
      {...{ width, form, returnFocus, onClose, onDiscard, onStepBack }}
      {...{ holdOpen, ref }}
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
  holdOpen = false,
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
          "flex max-h-[calc(100dvh-2rem)] flex-col overflow-hidden rounded-sm border border-input bg-white",
          width,
        )}
        {...(phoneBack
          ? {
              phoneScreen: {
                title,
                back: phoneBack,
                className: phoneScreenBarClassName,
                action: phoneContext && (
                  <span className="mr-2.5 min-w-0 flex-1 truncate text-right text-meta text-muted-foreground">
                    {phoneContext}
                  </span>
                ),
              },
            }
          : { phoneSheet: { title } })}
        {...(context || description ? {} : { "aria-describedby": undefined })}
        onInteractOutside={
          holdOpen ? (event) => event.preventDefault() : undefined
        }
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

/** The top line of a window on wide screens. Phones show only the context here, under their own bar. */
export function DialogTitleBar({
  title,
  context,
  phoneContext,
  saving = false,
}: Pick<
  DialogFrameLayoutProps,
  "title" | "context" | "phoneContext" | "saving"
>) {
  return (
    <header
      className={cn(
        "flex h-10 shrink-0 items-center gap-2 border-b border-border pr-1 pl-4 max-lg:h-auto max-lg:border-b-0 max-lg:px-3 max-lg:pt-3",
        (!context || phoneContext) && "max-lg:hidden",
      )}
    >
      <DialogTitle className="shrink-0 text-[0.9375rem] font-semibold text-foreground max-lg:hidden">
        {title}
      </DialogTitle>
      {context ? (
        <DialogDescription
          className="min-w-0 flex-1 text-meta text-muted-foreground lg:truncate"
          title={typeof context === "string" ? context : undefined}
        >
          {context}
        </DialogDescription>
      ) : (
        <span className="flex-1" />
      )}
      <DialogClose
        className="flex size-8 shrink-0 items-center justify-center rounded-sm text-foreground-subtle hover:bg-panel focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none disabled:opacity-50 max-lg:hidden"
        disabled={saving}
      >
        <XIcon className="size-4" aria-hidden="true" />
        <span className="sr-only">창 닫기</span>
      </DialogClose>
    </header>
  );
}

/** The inside of a `DialogFrame`. On its own only in a `DialogWindow`. */
export function DialogFrameLayout({
  title,
  context,
  phoneContext,
  description,
  facts,
  intro,
  tabs,
  saving = false,
  savingNote,
  error,
  note,
  closeLabel,
  actions,
  picking = false,
  fill = false,
  children,
}: DialogFrameLayoutProps) {
  useClearEnteredOnUnmount();
  return (
    <>
      <DialogTitleBar {...{ title, context, phoneContext, saving }} />
      {description && !context ? (
        <DialogDescription className="sr-only">{description}</DialogDescription>
      ) : null}
      {facts?.length ? (
        <div className="shrink-0 px-4 pt-3 max-lg:px-3">
          <DialogFacts facts={facts} />
        </div>
      ) : null}
      {tabs ? (
        <div className="flex shrink-0 px-4 pt-2.5 has-data-folder-tabs:border-b has-data-folder-tabs:border-input max-lg:px-3">
          {tabs}
        </div>
      ) : null}
      <div
        data-slot="dialog-frame-body"
        className={cn(
          fill
            ? "flex min-h-0 flex-1 flex-col"
            : "table-scroll min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4 max-lg:px-3 max-lg:py-3 [&_:is(form,fieldset)]:space-y-3",
          !fill &&
            !actions &&
            "max-lg:pb-[max(0.75rem,env(safe-area-inset-bottom))]",
        )}
      >
        {intro ? <DialogNotice>{intro}</DialogNotice> : null}
        {children}
      </div>
      <DialogFootBar
        {...{ saving, savingNote, error, note, closeLabel, actions, picking }}
      />
    </>
  );
}

/** The line of buttons at the bottom of a window, with an error above it. */
export function DialogFootBar({
  saving = false,
  savingNote = "저장이 끝날 때까지 닫을 수 없습니다.",
  error,
  note,
  closeLabel,
  actions,
  picking = false,
}: Pick<
  DialogFrameLayoutProps,
  | "saving"
  | "savingNote"
  | "error"
  | "note"
  | "closeLabel"
  | "actions"
  | "picking"
>) {
  const { goBack, inner } = useDialogBack();
  const line = saving ? (savingNote ?? note) : note;
  return (
    <>
      {error ? (
        <InlineError className="mx-4 mb-3 shrink-0 max-lg:mx-3">
          {error}
        </InlineError>
      ) : null}
      {note ? (
        <p className="shrink-0 border-t border-border px-4 pt-2 text-meta text-muted-foreground lg:hidden">
          {note}
        </p>
      ) : null}
      <DialogActions
        className={cn(
          "flex shrink-0 items-center justify-end gap-1.5 border-t border-border px-4 py-2 max-lg:border-border! max-lg:px-3! max-lg:pt-2.5! lg:[&>button:last-child]:ml-1.5",
          note && "max-lg:border-t-0! max-lg:pt-2!",
          // Phones have `‹` or ✕ at the top.
          !actions && "max-lg:hidden!",
          picking && "hidden",
        )}
      >
        {line ? (
          <p className="min-w-0 flex-1 text-meta text-muted-foreground max-lg:hidden">
            {line}
          </p>
        ) : null}
        <Button
          variant="outline"
          className="max-lg:hidden"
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

/** Values side by side, each under its name. Numbers are large, as in a detail. */
export function DialogFacts({ facts }: { facts: DialogFact[] }) {
  return (
    <FactCard>
      {facts.map(({ label, value, tone }) => (
        <FactItem key={label} label={label} tone={tone} large>
          {value}
        </FactItem>
      ))}
    </FactCard>
  );
}

/** The line of `FactItem`s, for values that are not a plain list. */
export function FactCard({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    // Cuts off the rule before the first value of each line.
    <div className={cn("overflow-hidden", className)}>
      <dl className="-mr-4 -ml-[17px] flex flex-wrap gap-y-2">{children}</dl>
    </div>
  );
}

export function FactItem({
  label,
  tone = "default",
  large = false,
  wide = false,
  children,
}: {
  label: ReactNode;
  tone?: DialogFact["tone"];
  /** For the figures at the top of a window. */
  large?: boolean;
  /** A line of its own: written text. */
  wide?: boolean;
  children: ReactNode;
}) {
  const figure = large ? splitUnit(children) : null;
  return (
    <div
      className={cn(
        "max-w-full min-w-24 flex-auto border-l border-border-subtle px-4",
        wide && "basis-full",
      )}
    >
      <dt className="text-meta text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          "font-semibold break-words tabular-nums",
          figure
            ? "text-xl leading-6.5 whitespace-nowrap"
            : large
              ? "text-[0.9375rem] leading-5 break-keep"
              : "text-sm leading-6",
          FACT_TONES[tone],
        )}
      >
        {figure ? (
          <>
            {figure.number}
            <span className="ml-0.5 text-sm font-normal text-foreground">
              {figure.unit}
            </span>
          </>
        ) : (
          children
        )}
      </dd>
    </div>
  );
}

/** `120분` as a number and its unit. Null for a name, a date or anything else. */
function splitUnit(children: ReactNode) {
  const parts = Array.isArray(children) ? children : [children];
  if (!parts.every((part) => ["string", "number"].includes(typeof part)))
    return null;
  const match = /^([+-]?[\d,.]+)(\D*)$/.exec(parts.join(""));
  return match && { number: match[1], unit: match[2] };
}

/** Content with a title above it. */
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
      <div className="mb-1.5 flex min-h-5 items-center justify-between gap-2">
        <h3 className="min-w-0 text-sm font-semibold text-foreground">
          {title}
        </h3>
        {action}
      </div>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

const NOTICE_TONES = {
  good: "border-input bg-accent text-primary-strong",
  info: "border-info-border bg-info-soft text-info",
  warning: "border-warning-border bg-warning-soft text-warning",
  bad: "border-destructive-border bg-destructive-soft text-destructive",
} as const;

/** One or two sentences. Coloured only when they must not be missed. */
export function DialogNotice({
  tone = "plain",
  children,
}: {
  tone?: "plain" | keyof typeof NOTICE_TONES;
  children: ReactNode;
}) {
  if (tone === "plain")
    return (
      <div className="text-meta break-keep text-muted-foreground">
        {children}
      </div>
    );
  return (
    <div
      className={cn(
        "rounded-sm border px-3 py-2 text-sm break-keep",
        NOTICE_TONES[tone],
      )}
    >
      {children}
    </div>
  );
}

/** Text or choices: anything that is neither fields, a list nor a table. */
export function DialogCard({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <div className={cn("text-sm", className)}>{children}</div>;
}

/** Things one below the other. The children are `<li>`s. */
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
        "text-sm [&>li]:py-2 [&>li+li]:border-t [&>li+li]:border-border-subtle [&>li:first-child]:pt-0 [&>li:last-child]:pb-0",
        className,
      )}
    >
      {children}
    </ul>
  );
}

/**
 * A table. Cells take `text-right` and the like. The first column is the row's number (`RowNoHead`,
 * `RowNo`).
 */
export function DialogTable({
  className,
  stickyHead = false,
  scroll = false,
  children,
}: {
  className?: string;
  /** For a long table that is all of the window: the window scrolls, and the head stays. */
  stickyHead?: boolean;
  /** In a column of a `fill` window: the table scrolls in the height that is left, under its head. */
  scroll?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      data-slot="dialog-table"
      className={
        stickyHead
          ? "-mt-4 max-lg:-mt-3"
          : cn(
              "table-scroll min-w-0",
              scroll ? "min-h-0 overflow-auto" : "overflow-x-auto",
            )
      }
    >
      <table
        className={cn(
          "w-full border-separate border-spacing-0 text-left text-sm [&_:is(td,th)]:border-b [&_:is(td,th)]:border-border-subtle [&_:is(td,th)]:px-3 [&_:is(td,th):first-child]:pl-0 [&_:is(td,th):last-child]:pr-0 [&_tbody_:is(td,th)]:h-9 [&_tbody_:is(td,th)]:tabular-nums [&_thead_:is(td,th)]:h-7.5 [&_thead_:is(td,th)]:text-meta [&_thead_:is(td,th)]:font-normal [&_thead_:is(td,th)]:whitespace-nowrap [&_thead_:is(td,th)]:text-muted-foreground",
          (stickyHead || scroll) &&
            "[&_thead_:is(td,th)]:sticky [&_thead_:is(td,th)]:top-0 [&_thead_:is(td,th)]:z-1 [&_thead_:is(td,th)]:bg-white",
          className,
        )}
      >
        {children}
      </table>
    </div>
  );
}

/** The head of the column of row numbers. */
export function RowNoHead() {
  return (
    <th scope="col" className="w-10 min-w-10 text-right!">
      No.
    </th>
  );
}

/** The number of a row, counted from 0. */
export function RowNo({
  index,
  className,
}: {
  index: number;
  className?: string;
}) {
  return (
    <td className={cn("text-right text-muted-foreground", className)}>
      {index + 1}
    </td>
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
        <p
          role="status"
          className="py-6 text-center text-sm text-muted-foreground"
        >
          {loading}
        </p>
      )}
    </DialogFrame>
  );
}
