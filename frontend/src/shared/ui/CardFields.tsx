"use client";

import {
  createContext,
  useContext,
  useId,
  type ComponentProps,
  type ReactNode,
} from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/shared/lib/cn";

const CardContext = createContext(false);

/** True inside `CardFields`, where `FormField` puts its label on the left. */
export function useInCard() {
  return useContext(CardContext);
}

/** On a card a control has no frame, so an empty one needs a word to be seen. */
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

/** The surface of a card. By hand only where a card changes its shape on phones. */
export const cardClassName =
  "rounded-sm bg-white shadow-[0_0_0_1px_rgb(23_37_27/0.06),0_1px_2px_rgb(23_37_27/0.05)]";

/**
 * Fields that belong together, on one white card. For the content of a `DialogFrame`. Put them in
 * `CardRow`s: every `FormField` inside gets its label on the left and a control without a frame.
 * For a label a little too long for its column: `className="[--card-label:96px]"`.
 *
 * The look of `react-select` and of the open list of a select on a card is in globals.css.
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
      <div
        data-slot="card-fields"
        className={cn(cardClassName, "p-[3px]", className)}
      >
        {children}
      </div>
    </CardContext>
  );
}

/**
 * Fields one below the other, or two in a line on wide screens. A field that needs the whole line
 * goes in a `CardRow` of its own.
 */
export function CardRow({
  columns = 1,
  children,
}: {
  columns?: 1 | 2;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "relative grid gap-y-[3px] not-first:mt-[3px] not-first:before:absolute not-first:before:inset-x-3 not-first:before:-top-0.5 not-first:before:h-px not-first:before:bg-track",
        columns === 1
          ? "[&>*+*]:before:absolute [&>*+*]:before:inset-x-3 [&>*+*]:before:-top-0.5 [&>*+*]:before:h-px [&>*+*]:before:bg-track"
          : [
              "max-lg:[&>*+*]:before:absolute max-lg:[&>*+*]:before:inset-x-3 max-lg:[&>*+*]:before:-top-0.5 max-lg:[&>*+*]:before:h-px max-lg:[&>*+*]:before:bg-track",
              "lg:grid-cols-2 lg:gap-x-[9px]",
              "lg:[&>*:nth-child(even)]:before:absolute lg:[&>*:nth-child(even)]:before:top-1/2 lg:[&>*:nth-child(even)]:before:-left-[5px] lg:[&>*:nth-child(even)]:before:h-[18px] lg:[&>*:nth-child(even)]:before:w-px lg:[&>*:nth-child(even)]:before:-translate-y-1/2 lg:[&>*:nth-child(even)]:before:bg-track",
              // A third field starts a line of its own: one rule across both columns.
              "lg:[&>*:nth-child(2n+3)]:before:absolute lg:[&>*:nth-child(2n+3)]:before:-top-0.5 lg:[&>*:nth-child(2n+3)]:before:left-3 lg:[&>*:nth-child(2n+3)]:before:h-px lg:[&>*:nth-child(2n+3)]:before:w-[calc(200%-15px)] lg:[&>*:nth-child(2n+3)]:before:bg-track",
            ],
      )}
    >
      {children}
    </div>
  );
}

/** The row lights up instead of the control, and an empty select looks empty. */
const cellControlsClassName =
  "[&_[data-control]]:h-10 [&_[data-control]]:rounded-none [&_[data-control]]:border-0 [&_[data-control]]:bg-transparent [&_[data-control]]:px-0 [&_[data-control]]:text-[15px] [&_[data-control]]:font-medium [&_[data-control]]:ring-0 [&_[data-control]]:tabular-nums [&_[data-control]]:placeholder:font-normal max-lg:[&_[data-control]]:h-[42px] max-lg:[&_[data-control]]:text-base [&_input[type=number]]:[appearance:textfield] [&_input::-webkit-inner-spin-button]:appearance-none [&_select]:cursor-pointer [&_select]:appearance-none [&_select]:pr-5! [&_select:has(option[value='']:checked)]:font-normal [&_select:has(option[value='']:checked)]:text-muted-foreground [&_textarea[data-control]]:block [&_textarea[data-control]]:field-sizing-content [&_textarea[data-control]]:h-auto [&_textarea[data-control]]:min-h-10 [&_textarea[data-control]]:resize-none [&_textarea[data-control]]:py-2.5 [&_textarea[data-control]]:leading-5";

/**
 * One field of a card by hand: for a label with a button in it, which must not be inside the
 * `<label>` of a `FormField`.
 */
export function CardCell({
  as: Tag = "div",
  label,
  hint,
  className,
  children,
}: {
  as?: "div" | "label";
  label: ReactNode;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tag
      data-slot="form-field"
      className={cn(
        "group/cell relative flex min-h-10 min-w-0 items-center gap-1 rounded-[3px] px-3 transition-colors has-[:is([data-control],[class*='-control']):focus-within]:bg-[#eaf5ec]! has-[:is([data-control],[class*='-control']):focus-within]:shadow-[inset_0_0_0_1.5px_var(--color-primary)] has-[[data-control]:enabled]:hover:bg-[#f3f6f2] motion-reduce:transition-none max-lg:min-h-[45px]",
        className,
      )}
    >
      <span className="w-(--card-label,78px) shrink-0 text-sm leading-[18px] break-keep text-label group-has-[textarea]/cell:self-start group-has-[textarea]/cell:pt-[11px] max-lg:w-(--card-label,88px) max-lg:text-[15px] max-lg:group-has-[textarea]/cell:pt-3">
        {label}
      </span>
      <span
        className={cn(
          "flex min-w-0 flex-1 flex-col justify-center text-[15px]",
          cellControlsClassName,
        )}
      >
        {children}
        {hint ? (
          <span className="pb-1.5 text-xs break-keep text-label">{hint}</span>
        ) : null}
      </span>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute right-3 hidden size-3.5 text-label transition-transform group-has-[select]/cell:block group-has-[select:open]/cell:rotate-180 motion-reduce:transition-none"
      />
    </Tag>
  );
}

/** For a field whose value is not the one it started with. */
export const changedCellClassName = "bg-warning-soft";

/** A line of a card that is not a field: a checkbox, a button, a sentence. */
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
        "relative flex min-h-10 min-w-0 items-center gap-2 rounded-[3px] px-3 py-1 text-sm max-lg:min-h-[45px] max-lg:text-[15px]",
        Tag === "label" && "cursor-pointer hover:bg-[#f3f6f2]",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

/** For a cell of a `DialogTable` with one control in it: the control lights up, not the row. */
export const tableControlClassName =
  "px-0.5! [&_[data-control]]:h-[34px] [&_[data-control]]:rounded-[3px] [&_[data-control]]:border-0 [&_[data-control]]:bg-transparent [&_[data-control]]:px-2 [&_[data-control]]:font-medium [&_[data-control]]:ring-0 [&_[data-control]]:tabular-nums [&_[data-control]]:placeholder:font-normal [&_[data-control]:enabled]:hover:bg-[#f3f6f2] [&_[data-control]:focus]:bg-[#eaf5ec]! [&_[data-control]:focus]:shadow-[inset_0_0_0_1.5px_var(--color-primary)] max-lg:[&_[data-control]]:h-[42px] [&_input[type=number]]:[appearance:textfield] [&_input[type=number]]:text-right [&_input::-webkit-inner-spin-button]:appearance-none";

/** A sentence under a card, about what is on it. */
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
      className={cn(
        "mt-1.5 px-3 text-[12.5px] leading-[18px] break-keep text-label max-lg:text-[13px]",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

/** The one value a window is about: larger than the rest, and only underlined while typing. */
export function CardMainInput({
  className,
  ...props
}: ComponentProps<"input">) {
  return (
    <input
      className={cn(
        // `!` where the size is given: phones set the text size of every input outside the layers.
        "min-w-0 [appearance:textfield] appearance-none border-b-2 border-transparent bg-transparent p-0 font-bold text-foreground tabular-nums outline-none placeholder:font-normal placeholder:text-muted-foreground focus:border-primary [&::-webkit-inner-spin-button]:appearance-none",
        className,
      )}
      {...props}
    />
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
  className,
}: {
  label: string;
  value: T | "";
  options: {
    value: T;
    label: ReactNode;
    /** A `bg-*` class: a mark beside the text. */
    mark?: string;
  }[];
  onChange: (value: T) => void;
  /** Across the window, on a line of its own. */
  wide?: boolean;
  /** When nothing is chosen at first (`value=""`). */
  required?: boolean;
  className?: string;
}) {
  const name = useId();
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(
        "flex gap-0.5 rounded-sm bg-track p-0.5",
        !wide && "w-fit",
        className,
      )}
    >
      {options.map((option) => (
        <label
          key={option.value}
          className={cn(
            "relative flex items-center justify-center gap-1.5 rounded-[3px] px-3 text-sm font-medium text-[#4a564e] has-checked:bg-white has-checked:font-semibold has-checked:text-foreground has-checked:shadow-[0_1px_2px_rgb(23_37_27/0.14)] has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-primary has-disabled:opacity-60",
            wide
              ? "min-h-8 flex-1 text-center leading-[18px] text-balance break-keep max-lg:min-h-11.5"
              : "h-7 whitespace-nowrap max-lg:h-8.5 max-lg:text-[15px]",
            // Nothing is chosen yet: each one looks like a button.
            value === "" && "bg-white/70",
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
          {option.mark ? (
            <span
              aria-hidden="true"
              className={cn("size-2 rounded-[1px]", option.mark)}
            />
          ) : null}
          {option.label}
        </label>
      ))}
    </div>
  );
}
