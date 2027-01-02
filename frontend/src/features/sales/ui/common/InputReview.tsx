import { createContext, use, type ReactNode } from "react";
import { components, type GroupBase, type InputProps } from "react-select";
import { cn } from "@/shared/lib/cn";

export type InputReview = {
  reason: string;
  onConfirm: () => void;
  /** Links the field to its line in the list of things to look at. */
  target: string;
};

export function ReviewSelectInput<
  Option,
  Multi extends boolean,
  Group extends GroupBase<Option>,
>(props: InputProps<Option, Multi, Group>) {
  const description = (
    props.selectProps as typeof props.selectProps & {
      "aria-describedby"?: string;
    }
  )["aria-describedby"];
  return (
    <components.Input
      {...props}
      aria-describedby={
        [props["aria-describedby"], description].filter(Boolean).join(" ") ||
        undefined
      }
    />
  );
}

/** The target of the line being looked at in the list. */
export const ActiveReviewContext = createContext<string | null>(null);

export function useActiveReview(review?: InputReview) {
  const active = use(ActiveReviewContext);
  return review != null && review.target === active;
}

/**
 * For a field without a frame of its own, in a `CardFields` or a table: its whole cell is marked.
 * Put a `ReviewReason` in the cell.
 */
export function useReviewCell(review?: InputReview) {
  const active = useActiveReview(review);
  return {
    "data-review-target": review?.target,
    className: review
      ? cn(
          "bg-warning-soft",
          active &&
            "outline-2 -outline-offset-2 outline-[#c77700] outline-solid",
        )
      : undefined,
  };
}

/** Read out with the field: give the field `aria-describedby={id}`. */
export function ReviewReason({
  id,
  review,
}: {
  id: string;
  review?: InputReview;
}) {
  return review ? (
    <span id={id} className="sr-only">
      확인 필요 · {review.reason}
    </span>
  ) : null;
}

/**
 * Marks a field that has to be looked at. The reason and the button that settles it are in
 * `SalesSlipReviewList`; screen readers also hear the reason at the field.
 */
export function ReviewField({
  id,
  review,
  className,
  inCell = false,
  children,
}: {
  id: string;
  review?: InputReview;
  className?: string;
  /** The cell around it is marked instead: see `useReviewCell`. */
  inCell?: boolean;
  children: ReactNode;
}) {
  const active = useActiveReview(review);
  return (
    <div
      data-review-target={inCell ? undefined : review?.target}
      className={cn(
        className,
        active &&
          !inCell &&
          "rounded-md outline-3 outline-offset-4 outline-amber-400/60 outline-solid",
      )}
    >
      {children}
      <span id={id} className="sr-only">
        {review ? `확인 필요 · ${review.reason}` : null}
      </span>
    </div>
  );
}
