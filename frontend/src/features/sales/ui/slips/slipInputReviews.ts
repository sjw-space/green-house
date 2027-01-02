import {
  salesReviewGroupOf,
  salesReviewTarget,
  type SalesReviewGroup,
} from "../../lib/salesPhotoReviews";
import type {
  SalesItemForm,
  SalesReviewField,
  SalesSlipForm,
} from "../../model/types";
import type { InputReview } from "../common/InputReview";

export type ConfirmReview = (
  field: SalesReviewField,
  indices?: number[],
) => void;

/** The mark of a field of the slip, if it has to be looked at. */
export function slipReview(
  form: SalesSlipForm,
  field: SalesReviewField,
  onConfirm?: ConfirmReview,
): InputReview | undefined {
  return toReview(
    salesReviewGroupOf(form.fieldReviews, field),
    salesReviewTarget(field),
    onConfirm,
  );
}

/** Fields filled in from one calculation are one thing to look at. */
export function slipItemReview(
  item: SalesItemForm,
  index: number,
  field: SalesReviewField,
  onConfirm?: ConfirmReview,
): InputReview | undefined {
  return toReview(
    salesReviewGroupOf(item.fieldReviews, field),
    salesReviewTarget(field, index),
    onConfirm,
    [index],
  );
}

/** Rows of one variety share its field, so their marks are shown and settled as one. */
export function slipVarietyReview(
  form: SalesSlipForm,
  indices: number[],
  onConfirm?: ConfirmReview,
): InputReview | undefined {
  const groups = indices.flatMap((index) => {
    const group = salesReviewGroupOf(
      form.items[index]?.fieldReviews,
      "ITEM_NAME",
      "GENUS",
    );
    return group ? [{ index, group }] : [];
  });
  return groups.length && onConfirm
    ? {
        reason: [...new Set(groups.flatMap(({ group }) => group.reasons))].join(
          " · ",
        ),
        target: salesReviewTarget("ITEM_NAME", indices[0]),
        onConfirm: () =>
          groups.forEach(({ index, group }) =>
            group.fields.forEach((name) => onConfirm(name, [index])),
          ),
      }
    : undefined;
}

function toReview(
  group: SalesReviewGroup | undefined,
  target: string,
  onConfirm?: ConfirmReview,
  indices?: number[],
): InputReview | undefined {
  return group && onConfirm
    ? {
        reason: group.reasons.join(" · "),
        target,
        onConfirm: () =>
          group.fields.forEach((name) => onConfirm(name, indices)),
      }
    : undefined;
}
