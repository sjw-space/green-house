"use client";

import {
  createContext,
  useContext,
  useId,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/shared/lib/cn";

const CardContext = createContext(false);

/** True inside `CardFields`, where `FormField` puts its label on the left. */
export function useInCard() {
  return useContext(CardContext);
}

/** In a box a control has no frame of its own, so an empty one needs a word to be seen. */
export function useFieldPlaceholder(disabled?: boolean) {
  return useContext(CardContext) && !disabled ? "입력" : undefined;
}

/**
 * For a window opened from inside `CardFields`: it is a child there in React although it is drawn
 * elsewhere, so without this its fields would become rows too.
 */
export function OutsideCardFields({ children }: { children: ReactNode }) {
  return <CardContext value={false}>{children}</CardContext>;
}

/**
 * The frame of a box one fills in or presses. What can only be read has none. By hand only where a
 * box is not made of `CardRow`s.
 */
export const cardClassName = "rounded-sm border border-input bg-white";

/**
 * Fields that belong together, in one box. For the content of a `DialogFrame`. Put them in
 * `CardRow`s: every `FormField` inside gets its label on the left and a control without a frame.
 * For a label a little too long for its column: `className="[--card-label:96px]"`.
 *
 * The look of `react-select` and of the open list of a select in a box is in globals.css.
 */
export function CardFields({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <CardContext value>
      <div data-slot="card-fields" className={cn(cardClassName, className)}>
        {children}
      </div>
    </CardContext>
  );
}

/**
 * Fields one below the other, or two or three in a line on wide screens. A field that needs the
 * whole line goes in a `CardRow` of its own.
 */
export function CardRow({
  columns = 1,
  phonePairs = false,
  children,
}: {
  /** Of three, the middle one is the widest: a name between two short values. */
  columns?: 1 | 2 | 3;
  /** Two in a line on phones too, for short numbers. */
  phonePairs?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "grid border-border-subtle not-first:border-t [&>*]:border-border-subtle",
        phonePairs
          ? "grid-cols-2 [--card-label:3.25rem] [&>*:nth-child(even)]:border-l [&>*:nth-child(n+3)]:border-t"
          : columns === 1
            ? "[&>*+*]:border-t"
            : columns === 3
              ? [
                  "max-lg:[&>*+*]:border-t",
                  "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1fr)]",
                  "lg:[&>*+*]:before:absolute lg:[&>*+*]:before:top-1/2 lg:[&>*+*]:before:left-0 lg:[&>*+*]:before:h-3.5 lg:[&>*+*]:before:w-px lg:[&>*+*]:before:-translate-y-1/2 lg:[&>*+*]:before:bg-input",
                ]
              : [
                  "max-lg:[&>*+*]:border-t",
                  "lg:grid-cols-2 lg:[&>*:nth-child(n+3)]:border-t",
                  // The last of an odd number takes the whole line, and so does the rule above it.
                  "lg:[&>*:last-child:nth-child(odd)]:col-span-2",
                  "lg:[&>*:nth-child(even)]:before:absolute lg:[&>*:nth-child(even)]:before:top-1/2 lg:[&>*:nth-child(even)]:before:left-0 lg:[&>*:nth-child(even)]:before:h-3.5 lg:[&>*:nth-child(even)]:before:w-px lg:[&>*:nth-child(even)]:before:-translate-y-1/2 lg:[&>*:nth-child(even)]:before:bg-input",
                ],
      )}
    >
      {children}
    </div>
  );
}

/** The row shows the focus instead of the control, and an empty select looks empty. */
const cellControlsClassName =
  "[&_[data-control]]:h-9.5 [&_[data-control]]:rounded-none [&_[data-control]]:border-0 [&_[data-control]]:bg-transparent [&_[data-control]]:px-0 [&_[data-control]]:text-sm [&_[data-control]]:ring-0 [&_[data-control]]:tabular-nums max-lg:[&_[data-control]]:h-11.5 max-lg:[&_[data-control]]:text-base [&_input[type=number]]:[appearance:textfield] [&_input::-webkit-inner-spin-button]:appearance-none [&_select]:cursor-pointer [&_select]:appearance-none [&_select]:pr-5! [&_select:has(option[value='']:checked)]:text-muted-foreground [&_textarea[data-control]]:block [&_textarea[data-control]]:field-sizing-content [&_textarea[data-control]]:h-auto [&_textarea[data-control]]:min-h-9.5 [&_textarea[data-control]]:resize-none [&_textarea[data-control]]:py-[9px] max-lg:[&_textarea[data-control]]:py-3 [&_textarea[data-control]]:leading-5";

/**
 * One field of a box by hand: for a label with a button in it, which must not be inside the
 * `<label>` of a `FormField`.
 */
export function CardCell({
  as: Tag = "div",
  label,
  hint,
  className,
  children,
  ...props
}: Omit<ComponentPropsWithoutRef<"div">, "children"> & {
  as?: "div" | "label";
  label: ReactNode;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Tag
      {...(props as object)}
      data-slot="form-field"
      className={cn(
        "group/cell relative flex min-h-9.5 min-w-0 items-center gap-1 rounded-[3px] px-3 has-[:is([data-control],[class*='-control']):focus-within]:shadow-[inset_0_0_0_1.5px_var(--color-primary)] max-lg:min-h-11.5",
        className,
      )}
    >
      <span className="w-(--card-label,78px) shrink-0 text-meta leading-4.5 break-keep text-label group-has-[textarea]/cell:self-start group-has-[textarea]/cell:pt-2.5 max-lg:w-(--card-label,88px) max-lg:text-[0.9375rem] max-lg:group-has-[textarea]/cell:pt-3.5">
        {label}
      </span>
      <span
        className={cn(
          "flex min-w-0 flex-1 flex-col justify-center text-sm max-lg:text-base",
          cellControlsClassName,
        )}
      >
        {children}
        {hint ? (
          <span className="pb-1.5 text-meta leading-4.5 break-keep text-label">
            {hint}
          </span>
        ) : null}
      </span>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute right-3 hidden size-4 text-foreground-subtle transition-transform group-has-[select]/cell:block group-has-[select:open]/cell:rotate-180 motion-reduce:transition-none"
      />
    </Tag>
  );
}

/** For a field whose value is not the one it started with. Its hint says what that was. */
export const changedCellClassName = "[&_[data-control]]:font-semibold";

/** A line of a box that is not a field: a checkbox, a button, a sentence. */
export function CardLine({
  as: Tag = "div",
  className,
  children,
}: {
  /** `label` when it holds one checkbox. */
  as?: "div" | "label";
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tag
      className={cn(
        "relative flex min-h-9.5 min-w-0 items-center gap-2 rounded-[3px] px-3 py-1 text-sm max-lg:min-h-11.5 max-lg:text-base",
        Tag === "label" && "cursor-pointer hover:bg-panel",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

/** For a cell of a `DialogTable` with one control in it: a box of its own, to tell it from text. */
export const tableControlClassName =
  "h-10! px-1! first:pl-0! last:pr-0! [&_[data-control]]:h-8 [&_[data-control]]:px-2 [&_[data-control]]:tabular-nums max-lg:[&_[data-control]]:h-11 [&_input[type=number]]:[appearance:textfield] [&_input[type=number]]:text-right [&_input::-webkit-inner-spin-button]:appearance-none";

/** A sentence under a box, about what is in it. */
export function CardHint({
  as: Tag = "p",
  role,
  className,
  children,
}: {
  /** `div` when it holds more than a sentence. */
  as?: "p" | "div";
  role?: "alert" | "status";
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tag
      role={role}
      className={cn("mt-1.5 px-3 text-meta break-keep text-label", className)}
    >
      {children}
    </Tag>
  );
}

/** Two to four choices that are all in sight. A select is for more. */
export function SegmentedRadio<T extends string>({
  label,
  value,
  options,
  onChange,
  wide = false,
  required = false,
  describedBy,
  className,
}: {
  label: string;
  value: T | "";
  options: { value: T; label: ReactNode }[];
  onChange: (value: T) => void;
  /** Across the window, on a line of its own. */
  wide?: boolean;
  /** When nothing is chosen at first (`value=""`). */
  required?: boolean;
  describedBy?: string;
  className?: string;
}) {
  const name = useId();
  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-describedby={describedBy}
      className={cn("flex", !wide && "w-fit max-lg:my-1", className)}
    >
      {options.map((option) => (
        <label
          key={option.value}
          className={cn(
            "relative flex items-center justify-center border border-input bg-white px-3 text-sm text-foreground-subtle not-first:-ml-px first:rounded-l-sm last:rounded-r-sm hover:bg-panel has-checked:bg-accent has-checked:font-semibold has-checked:text-foreground has-focus-visible:z-1 has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-primary has-disabled:bg-panel has-disabled:text-label",
            wide
              ? "min-h-9 flex-1 text-center leading-4.5 text-balance break-keep max-lg:min-h-13 max-lg:text-[0.9375rem]"
              : "h-8 whitespace-nowrap max-lg:h-11 max-lg:text-[0.9375rem]",
          )}
        >
          <input
            type="radio"
            name={name}
            required={required}
            value={option.value}
            checked={option.value === value}
            className="absolute inset-0 m-0 size-full cursor-pointer appearance-none opacity-0 disabled:cursor-not-allowed"
            onChange={() => onChange(option.value)}
          />
          {option.label}
        </label>
      ))}
    </div>
  );
}
