import { useEffect, useRef } from "react";
import { buttonVariants } from "@/shared/ui/primitives/button";
import { cn } from "@/shared/lib/cn";
import type {
  RereadFormField,
  RereadItemField,
} from "../../lib/salesPhotoReread";
import {
  salesReviewEntries,
  type SalesReviewEntry,
} from "../../lib/salesPhotoReviews";
import type { SalesReviewField, SalesSlipForm } from "../../model/types";

export type SalesReviewActions = {
  confirm: (field: SalesReviewField, indices?: number[]) => void;
  resolveReread: (
    choice:
      | { index: number; field: RereadItemField }
      | { index: null; field: RereadFormField },
    useRead: boolean,
  ) => void;
  confirmSharedQuantity: (id: number) => void;
  releaseSharedQuantity: (id: number) => void;
};

const buttonClass =
  "h-7 shrink-0 rounded-md border border-amber-400 bg-white px-2.5 text-xs font-semibold text-amber-950 hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60 max-lg:h-11 max-lg:px-3 max-lg:text-sm";

function showField(target: string | undefined, focus: boolean) {
  const field = target
    ? document.querySelector(`[data-review-target="${target}"]`)
    : null;
  field?.scrollIntoView({ block: "center" });
  if (focus)
    field
      ?.querySelector<HTMLElement>(
        "input:not([type='radio']), input:checked, select, textarea, [tabindex='0'], button",
      )
      ?.focus({ preventScroll: true });
}

/** Everything to look at on one slip, with its reason and the button that settles it. */
export function SalesSlipReviewList({
  form,
  disabled,
  actions,
  active,
  onActivate,
  followsForm = false,
  rows = false,
  className,
}: {
  form: SalesSlipForm;
  disabled: boolean;
  actions: SalesReviewActions;
  /** The target being looked at. */
  active: string | null;
  onActivate: (target: string | null) => void;
  /** Beside the form: settling one line also brings the field of the next into view. */
  followsForm?: boolean;
  /** Lines of the list around it instead of boxes. */
  rows?: boolean;
  className?: string;
}) {
  const listRef = useRef<HTMLUListElement>(null);
  const entries = salesReviewEntries(form);

  // Reaching a field in the form shows its line here.
  useEffect(() => {
    if (followsForm && active)
      listRef.current
        ?.querySelector("[data-active]")
        ?.scrollIntoView({ block: "nearest" });
  }, [active, followsForm]);

  if (!entries.length) return null;

  function settle(entry: SalesReviewEntry, action: () => void) {
    const at = entries.indexOf(entry);
    const next = entries[at + 1] ?? entries[at - 1];
    action();
    onActivate(next?.target ?? null);
    if (!next) return;
    if (followsForm) showField(next.target, false);
    // The pressed button goes away with its line.
    listRef.current?.children[entries.indexOf(next)]
      ?.querySelector<HTMLElement>("[data-settle]")
      ?.focus({ preventScroll: !followsForm });
  }

  function buttons(entry: SalesReviewEntry) {
    const { action } = entry;
    const button = (label: string, run: () => void, blocked = false) => (
      <button
        type="button"
        data-settle=""
        className={
          rows
            ? cn(buttonVariants({ variant: "outline" }), "h-7 px-2.5 text-meta")
            : buttonClass
        }
        disabled={disabled || blocked}
        onClick={() => settle(entry, run)}
      >
        {label}
      </button>
    );
    if (action.kind === "confirm")
      return button("확인", () =>
        action.fields.forEach((field) =>
          actions.confirm(field, action.indices),
        ),
      );
    if (action.kind === "shared")
      return (
        <>
          {button("묶음 해제", () => actions.releaseSharedQuantity(action.id))}
          {button(
            "배분 확인",
            () => actions.confirmSharedQuantity(action.id),
            !action.matched,
          )}
        </>
      );
    return (
      <>
        {button("입력한 값 유지", () => actions.resolveReread(action, false))}
        {button("다시 읽은 값 사용", () => actions.resolveReread(action, true))}
      </>
    );
  }

  return (
    <ul
      ref={listRef}
      aria-label="확인할 항목"
      className={cn(!rows && "space-y-1.5", className)}
    >
      {entries.map((entry) => {
        const current = active != null && entry.target === active;
        const text = rows ? (
          <>
            {entry.subject ? (
              <span className="text-label">{entry.subject} </span>
            ) : null}
            <strong className="font-semibold text-foreground">
              {entry.label}
            </strong>
            <span className="block text-meta text-warning">{entry.reason}</span>
          </>
        ) : (
          <>
            {entry.subject ? (
              <span className="block text-xs text-[#526158]">
                {entry.subject}
              </span>
            ) : null}
            <strong className="block text-sm leading-5 font-semibold text-foreground">
              {entry.label}
            </strong>
            <span className="block text-xs leading-[1.125rem] text-amber-900">
              {entry.reason}
            </span>
          </>
        );
        return (
          <li
            key={entry.key}
            aria-label={entry.label}
            data-active={current ? "" : undefined}
            className={cn(
              "flex items-center gap-2",
              // Two buttons do not fit beside the text.
              entry.action.kind !== "confirm" && "flex-wrap",
              rows
                ? [
                    "border-b border-border-subtle py-1.5 pr-3 pl-5.5 text-sm break-keep",
                    current && "bg-warning-soft",
                  ]
                : [
                    "rounded-md border bg-white p-2",
                    current ? "border-amber-600" : "border-amber-200",
                  ],
            )}
          >
            {entry.target ? (
              <button
                type="button"
                disabled={disabled}
                className={cn(
                  "min-w-0 flex-1 rounded-sm text-left break-words focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                  entry.action.kind !== "confirm" && "basis-full",
                )}
                onClick={() => {
                  onActivate(entry.target ?? null);
                  showField(entry.target, true);
                }}
              >
                {text}
              </button>
            ) : (
              <div
                className={cn(
                  "min-w-0 flex-1 break-words",
                  entry.action.kind !== "confirm" && "basis-full",
                )}
              >
                {text}
              </div>
            )}
            {buttons(entry)}
          </li>
        );
      })}
    </ul>
  );
}
