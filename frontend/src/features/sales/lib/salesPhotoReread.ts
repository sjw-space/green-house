import type { SalesItemForm, SalesSlipForm } from "../model/types";
import { distributeSalesItems, withSalesType } from "./salesForm";

/** Fields that only make sense together are kept or replaced together. */
const itemParts = {
  itemName: [
    "varietyId",
    "itemName",
    "genus",
    "varietyCandidates",
    "allocations",
    "allocationMode",
  ],
  spec: ["spec"],
  unit: ["unit"],
  boxes: ["boxes"],
  quantity: ["quantity"],
  unitPrice: ["unitPrice"],
  memo: ["memo"],
} as const satisfies Partial<
  Record<keyof SalesItemForm, readonly (keyof SalesItemForm)[]>
>;
export type RereadItemField = keyof typeof itemParts;
export const rereadItemFields = Object.keys(itemParts) as RereadItemField[];

export type RereadFormField =
  | "salesType"
  | "saleDate"
  | "partnerId"
  | "memo"
  | "items";

const reviewsOf: Record<RereadItemField, string[]> = {
  itemName: ["ITEM_NAME", "GENUS"],
  spec: ["GRADE"],
  unit: ["UNIT"],
  boxes: ["BOXES"],
  quantity: ["QUANTITY"],
  unitPrice: ["UNIT_PRICE"],
  memo: ["ITEM_MEMO"],
};

function part(item: SalesItemForm, field: RereadItemField) {
  return field === "itemName"
    ? JSON.stringify([item.varietyId, item.itemName, item.genus])
    : item[field];
}

function pick(item: SalesItemForm, field: RereadItemField) {
  return Object.fromEntries(
    itemParts[field].map((key) => [key, item[key]]),
  ) as Partial<SalesItemForm>;
}

function itemValues(items: SalesItemForm[]) {
  return JSON.stringify(
    items.map((item) => [
      ...rereadItemFields.map((field) => part(item, field)),
      item.allocations.map((a) => a.orchidGroupId),
    ]),
  );
}

/** Whether the person changed anything since `base` was filled in. */
export function hasOwnSalesInput(form: SalesSlipForm, base: SalesSlipForm) {
  return (
    form.salesType !== base.salesType ||
    form.saleDate !== base.saleDate ||
    form.partnerId !== base.partnerId ||
    form.memo !== base.memo ||
    form.internalMemo !== base.internalMemo ||
    itemValues(form.items) !== itemValues(base.items)
  );
}

/**
 * Brings a new reading into a form the person may have edited.
 *
 * @param base the form as the previous reading left it
 * @param current the form now
 * @param read the new reading on its own
 * @returns the new reading, except that values the person changed stay. Where the reading says
 *   something else, the read value waits in `reread` until the person chooses.
 */
export function mergeRereadSalesSlip(
  base: SalesSlipForm,
  current: SalesSlipForm,
  read: SalesSlipForm,
): SalesSlipForm {
  const reviews = { ...read.fieldReviews };
  const reread: Partial<SalesSlipForm> = {};
  let form: SalesSlipForm = { ...read, internalMemo: current.internalMemo };
  const ownType = current.salesType !== base.salesType;
  if (ownType && current.salesType !== read.salesType) {
    reread.salesType = read.salesType;
    form = withSalesType(form, current.salesType);
    delete reviews.SALES_TYPE;
  }
  if (current.saleDate !== base.saleDate) {
    if (read.saleDate !== current.saleDate) reread.saleDate = read.saleDate;
    form.saleDate = current.saleDate;
    delete reviews.SALE_DATE;
  }
  if (current.partnerId && (current.partnerId !== base.partnerId || ownType)) {
    if (read.partnerId && read.partnerId !== current.partnerId)
      reread.partnerId = read.partnerId;
    form.partnerId = current.partnerId;
    delete reviews.PARTNER;
  }
  if (current.memo !== base.memo) {
    if (read.memo !== current.memo) reread.memo = read.memo;
    form.memo = current.memo;
    delete reviews.SLIP_MEMO;
  }
  const sameRows =
    base.items.length === current.items.length &&
    base.items.length === read.items.length;
  if (sameRows)
    form.items = read.items.map((item, index) =>
      mergeItem(base.items[index], current.items[index], item),
    );
  else if (itemValues(current.items) !== itemValues(base.items)) {
    // Rows cannot be paired any more, so the lists are chosen as a whole.
    if (itemValues(current.items) !== itemValues(read.items))
      reread.items = read.items;
    form.items = current.items;
    form.sharedQuantities = current.sharedQuantities;
  }
  form.items = form.recordOnly ? form.items : distributeSalesItems(form.items);
  return {
    ...form,
    fieldReviews: reviews,
    reread: Object.keys(reread).length ? reread : undefined,
  };
}

function mergeItem(
  base: SalesItemForm,
  current: SalesItemForm,
  read: SalesItemForm,
): SalesItemForm {
  let item = read;
  let reread: Partial<SalesItemForm> = {};
  const reviews = { ...read.fieldReviews };
  for (const field of rereadItemFields) {
    const own =
      part(current, field) !== part(base, field) ||
      (field === "itemName" && current.allocations.length > 0);
    if (!own) continue;
    if (part(read, field) !== part(current, field))
      reread = { ...reread, [field]: read[field], ...pick(read, field) };
    item = { ...item, ...pick(current, field) };
    for (const review of reviewsOf[field]) {
      const key = review as keyof typeof reviews;
      // How a shared total was divided is still to be confirmed.
      if (reviews[key]?.cause !== "SHARED") delete reviews[key];
    }
  }
  const waiting = rereadItemFields.some((field) => field in reread);
  return {
    ...item,
    fieldReviews: reviews,
    reread: waiting ? reread : undefined,
  };
}

function without<T extends object>(value: T | undefined, keys: string[]) {
  const rest = Object.fromEntries(
    Object.entries(value ?? {}).filter(([key]) => !keys.includes(key)),
  ) as Partial<T>;
  return Object.keys(rest).length ? rest : undefined;
}

/** Fields of a row where the person's value and the new reading differ. */
export function waitingRereadFields(item: SalesItemForm): RereadItemField[] {
  return rereadItemFields.filter(
    (field) => item.reread && field in item.reread,
  );
}

export function resolveRereadItem(
  form: SalesSlipForm,
  index: number,
  field: RereadItemField,
  useRead: boolean,
): SalesSlipForm {
  const items = form.items.map((item, i) =>
    i !== index || !item.reread || !(field in item.reread)
      ? item
      : {
          ...item,
          ...(useRead ? pick(item.reread as SalesItemForm, field) : {}),
          reread: without(item.reread, [...itemParts[field]]),
        },
  );
  return {
    ...form,
    items: form.recordOnly ? items : distributeSalesItems(items),
  };
}

export function resolveRereadForm(
  form: SalesSlipForm,
  field: RereadFormField,
  useRead: boolean,
): SalesSlipForm {
  const read = form.reread;
  if (!read || !(field in read)) return form;
  const next = { ...form, reread: without(read, [field]) };
  if (!useRead) return next;
  if (field === "salesType")
    return { ...withSalesType(next, read.salesType!), reread: next.reread };
  return { ...next, [field]: read[field] };
}
