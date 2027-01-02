import { Button } from "@/shared/ui/primitives/button";
import type { SalesReviewEntry } from "../../lib/salesPhotoReviews";
import {
  reviewChoices,
  type SalesReviewActions,
} from "../slips/SalesSlipReviewList";

/** Phones: what to look at among the fields above, and the buttons that settle it. */
export function PhoneReviewLines({
  entries,
  actions,
  disabled,
}: {
  entries: SalesReviewEntry[];
  actions: SalesReviewActions;
  disabled: boolean;
}) {
  if (!entries.length) return null;
  return (
    <ul aria-label="확인할 항목" className="mt-1 space-y-1">
      {entries.map((entry) => (
        <li
          key={entry.key}
          aria-label={entry.label}
          className="flex min-h-11 flex-wrap items-center justify-end gap-x-2 gap-y-1"
        >
          <span className="min-w-40 flex-1 text-sm break-keep text-warning">
            <strong className="font-semibold">{entry.label}</strong>{" "}
            {entry.reason}
          </span>
          {reviewChoices(entry, actions).map(({ label, run, blocked }) => (
            <Button
              key={label}
              variant="outline"
              className="h-9 px-3 text-sm"
              disabled={disabled || blocked}
              onClick={run}
            >
              {label === "확인" ? "값이 맞음" : label}
            </Button>
          ))}
        </li>
      ))}
    </ul>
  );
}
