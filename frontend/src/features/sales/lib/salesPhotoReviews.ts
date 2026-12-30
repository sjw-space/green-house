import type {
  SalesFieldReviews,
  SalesItemForm,
  SalesReviewCause,
  SalesReviewField,
  SalesSharedQuantity,
  SalesSlipForm,
} from "../model/types";

/** One calculation or relation went wrong, so its fields are looked at and confirmed together. */
const JOINT_CAUSES: SalesReviewCause[] = [
  "CALCULATED",
  "MISMATCH",
  "SHARED",
  "INCLUSION",
];

/** Moving through the fields with the keyboard must not settle these. */
const EXPLICIT_CAUSES: SalesReviewCause[] = [
  "UNUSUAL",
  "MISMATCH",
  "SHARED",
  "INCLUSION",
  "OVERWRITTEN",
];

export type SalesReviewGroup = {
  cause: SalesReviewCause;
  fields: SalesReviewField[];
  reasons: string[];
};

export function needsExplicitConfirm(cause: SalesReviewCause) {
  return EXPLICIT_CAUSES.includes(cause);
}

export function salesReviewGroups(
  reviews: SalesFieldReviews | undefined,
): SalesReviewGroup[] {
  const groups = new Map<string, SalesReviewGroup>();
  for (const [name, review] of Object.entries(reviews ?? {})) {
    const field = name as SalesReviewField;
    // A name and its genus are one choice on the screen.
    const subject = field === "GENUS" ? "ITEM_NAME" : field;
    const key = JOINT_CAUSES.includes(review.cause) ? review.cause : subject;
    const group = groups.get(key);
    if (!group)
      groups.set(key, {
        cause: review.cause,
        fields: [field],
        reasons: [review.reason],
      });
    else {
      group.fields.push(field);
      if (!group.reasons.includes(review.reason))
        group.reasons.push(review.reason);
    }
  }
  return [...groups.values()];
}

/** Number of things to look at, not of marked fields. Rows sharing a total count once. */
export function salesReviewCount(form: SalesSlipForm) {
  const shared = new Set<number>();
  let count =
    salesReviewGroups(form.fieldReviews).length +
    Object.keys(form.reread ?? {}).length;
  for (const item of form.items) {
    count += Object.keys(item.reread ?? {}).length;
    for (const group of salesReviewGroups(item.fieldReviews)) {
      if (group.cause !== "SHARED" || item.sharedQuantityId == null) count++;
      else if (!shared.has(item.sharedQuantityId)) {
        shared.add(item.sharedQuantityId);
        count++;
      }
    }
  }
  return count;
}

export function sharedQuantityOf(form: SalesSlipForm, item: SalesItemForm) {
  const shared = form.sharedQuantities?.find(
    (entry) => entry.id === item.sharedQuantityId,
  );
  return shared
    ? { ...shared, entered: enteredQuantity(form.items, shared) }
    : undefined;
}

function enteredQuantity(items: SalesItemForm[], shared: SalesSharedQuantity) {
  return items
    .filter((item) => item.sharedQuantityId === shared.id)
    .reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
}

export function sharedQuantityIssue(form: SalesSlipForm): string | null {
  for (const shared of form.sharedQuantities ?? []) {
    if (!form.items.some((item) => item.sharedQuantityId === shared.id))
      continue;
    const entered = enteredQuantity(form.items, shared);
    if (entered !== shared.quantity)
      return `함께 적힌 총수량은 ${shared.quantity.toLocaleString()}개인데 나눈 수량의 합이 ${entered.toLocaleString()}개입니다. 수량을 맞추거나 묶음을 해제해주세요.`;
  }
  return null;
}

function withoutSharedReviews(item: SalesItemForm): SalesItemForm {
  return {
    ...item,
    fieldReviews: Object.fromEntries(
      Object.entries(item.fieldReviews ?? {}).filter(
        ([, review]) => review.cause !== "SHARED",
      ),
    ),
  };
}

/** Accepts how a total was divided. A division that does not add up stays open. */
export function confirmSharedQuantity(
  form: SalesSlipForm,
  id: number,
): SalesSlipForm {
  const shared = form.sharedQuantities?.find((entry) => entry.id === id);
  if (!shared || enteredQuantity(form.items, shared) !== shared.quantity)
    return form;
  return {
    ...form,
    items: form.items.map((item) =>
      item.sharedQuantityId === id ? withoutSharedReviews(item) : item,
    ),
  };
}

/** The rows were not written together after all. Their values stay as they are. */
export function releaseSharedQuantity(
  form: SalesSlipForm,
  id: number,
): SalesSlipForm {
  return {
    ...form,
    sharedQuantities: form.sharedQuantities?.filter((entry) => entry.id !== id),
    items: form.items.map((item) =>
      item.sharedQuantityId === id
        ? { ...withoutSharedReviews(item), sharedQuantityId: undefined }
        : item,
    ),
  };
}
