import type {
  SalesFieldReviews,
  SalesItemForm,
  SalesReviewCause,
  SalesReviewField,
  SalesSharedQuantity,
  SalesSlipForm,
} from "../model/types";
import { calculateSalesItemAmount } from "./salesForm";
import {
  waitingRereadFields,
  type RereadFormField,
  type RereadItemField,
} from "./salesPhotoReread";

/** One calculation or relation went wrong, so its fields are looked at and confirmed together. */
const JOINT_CAUSES: SalesReviewCause[] = [
  "CALCULATED",
  "MISMATCH",
  "SHARED",
  "INCLUSION",
];

export type SalesReviewGroup = {
  cause: SalesReviewCause;
  fields: SalesReviewField[];
  reasons: string[];
};

const causeLabels: Partial<Record<SalesReviewCause, string>> = {
  UNUSUAL: "평소와 다름",
  MISMATCH: "계산이 맞지 않음",
  INCLUSION: "품목 포함 여부",
  OVERWRITTEN: "고쳐 쓴 값",
  SHARED: "함께 적힌 값",
};
const fieldLabels: Partial<Record<SalesReviewField, string>> = {
  SALE_DATE: "판매일·출하일",
  PARTNER: "거래처",
  SALES_TYPE: "판매 유형",
  SLIP_MEMO: "메모",
  ITEM_NAME: "품종",
  GENUS: "속",
  GRADE: "등급",
  UNIT: "단위",
  BOXES: "상자 수",
  QUANTITY: "수량",
  UNIT_PRICE: "단가",
  AMOUNT: "금액",
  ITEM_MEMO: "품목 메모",
};

export function salesReviewGroupOf(
  reviews: SalesFieldReviews | undefined,
  ...fields: SalesReviewField[]
) {
  return salesReviewGroups(reviews).find((group) =>
    group.fields.some((field) => fields.includes(field)),
  );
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

/** Rows of one variety are entered as one, so their name is looked at once. */
export function salesVarietyKey(
  form: SalesSlipForm,
  item: SalesItemForm,
  index: number,
) {
  return form.recordOnly && !item.itemName
    ? `record-${index}`
    : JSON.stringify([item.varietyId, item.genus, item.itemName]);
}

export type SalesItemGroup = {
  key: string;
  varietyId: string;
  itemName: string;
  genus: string;
  rows: { item: SalesItemForm; index: number }[];
};

/** Items of one variety together, in the order the varieties first appear. */
export function salesItemGroups(form: SalesSlipForm): SalesItemGroup[] {
  const groups = new Map<string, SalesItemGroup>();
  form.items.forEach((item, index) => {
    const key = salesVarietyKey(form, item, index);
    const group = groups.get(key);
    if (group) group.rows.push({ item, index });
    else
      groups.set(key, {
        key,
        varietyId: item.varietyId,
        itemName: item.itemName,
        genus: item.genus,
        rows: [{ item, index }],
      });
  });
  return [...groups.values()];
}

/** Names the field on the screen that belongs to a mark. */
export function salesReviewTarget(field: SalesReviewField, index?: number) {
  const subject = field === "GENUS" ? "ITEM_NAME" : field;
  return index === undefined ? subject : `${subject}:${index}`;
}

export type SalesReviewEntry = {
  key: string;
  /** The row it is about, where the slip has several. */
  subject: string;
  label: string;
  reason: string;
  /** Missing when its field is not on the screen. */
  target?: string;
  action:
    | { kind: "confirm"; fields: SalesReviewField[]; indices?: number[] }
    | { kind: "shared"; id: number; matched: boolean }
    | { kind: "reread"; index: number; field: RereadItemField }
    | { kind: "reread"; index: null; field: RereadFormField };
};

const rereadItemLabels: Record<RereadItemField, string> = {
  itemName: "품종",
  spec: "등급",
  unit: "단위",
  boxes: "상자 수",
  quantity: "수량",
  unitPrice: "단가",
  memo: "품목 메모",
};

function join(parts: (string | undefined)[], separator = " · ") {
  return [...new Set(parts.filter(Boolean))].join(separator);
}

function groupLabel(
  group: SalesReviewGroup,
  valueOf: (field: SalesReviewField) => string | undefined,
) {
  const names = [
    ...new Set(
      group.fields
        .filter((field) => field !== "GENUS" || group.fields.length === 1)
        .flatMap((field) => fieldLabels[field] ?? []),
    ),
  ];
  // A partner is only known by its number here, so it has no value to show.
  const value = names.length === 1 ? valueOf(group.fields[0]) : undefined;
  const single = value === "" ? "빈칸" : value;
  return join([names.join("·"), single], " ");
}

function formValue(form: SalesSlipForm, field: SalesReviewField) {
  if (field === "SALES_TYPE")
    return form.salesType === "AUCTION" ? "경매 판매" : "일반 판매";
  if (field === "SALE_DATE") return form.saleDate;
  return field === "SLIP_MEMO" ? form.memo : undefined;
}

function itemValue(item: SalesItemForm, field: SalesReviewField) {
  const number = (value: string) =>
    value === "" ? "" : Number(value).toLocaleString();
  switch (field) {
    case "ITEM_NAME":
    case "GENUS":
      return item.itemName;
    case "GRADE":
      return item.spec;
    case "UNIT":
      return item.unit;
    case "BOXES":
      return number(item.boxes);
    case "QUANTITY":
      return number(item.quantity);
    case "UNIT_PRICE":
      return number(item.unitPrice);
    case "AMOUNT":
      return calculateSalesItemAmount(item).toLocaleString();
    default:
      return item.memo;
  }
}

function rereadFormEntries(form: SalesSlipForm): SalesReviewEntry[] {
  const read = form.reread;
  if (!read) return [];
  const values: [RereadFormField, string, string][] = [
    [
      "salesType",
      "판매 유형",
      read.salesType === "AUCTION" ? "경매 판매" : "일반 판매",
    ],
    ["saleDate", "판매일·출하일", read.saleDate ?? ""],
    ["partnerId", "거래처", "입력한 거래처와 다릅니다."],
    ["memo", "메모", read.memo ?? ""],
    [
      "items",
      "품목 전체",
      (read.items ?? [])
        .map((item) => `${item.itemName || "품종 미확인"} ${item.quantity}`)
        .join(", "),
    ],
  ];
  return values
    .filter(([field]) => field in read)
    .map(([field, label, value]) => ({
      key: `reread-${field}`,
      subject: "",
      label: `${label} 다시 읽은 값`,
      reason: value || "빈칸",
      action: { kind: "reread", index: null, field },
    }));
}

/** Everything that has to be looked at before saving, in the order of the screen. */
export function salesReviewEntries(form: SalesSlipForm): SalesReviewEntry[] {
  const entries: SalesReviewEntry[] = salesReviewGroups(form.fieldReviews).map(
    (group) => ({
      key: `form-${group.fields[0]}`,
      subject: "",
      label: groupLabel(group, (field) => formValue(form, field)),
      reason: join([causeLabels[group.cause], ...group.reasons]),
      target: salesReviewTarget(group.fields[0]),
      action: { kind: "confirm", fields: group.fields },
    }),
  );
  entries.push(...rereadFormEntries(form));

  const firstRows = new Map<string, number>();
  const varieties = new Map<string, SalesReviewEntry>();
  const sharedDone = new Set<number>();
  form.items.forEach((item, index) => {
    const varietyKey = salesVarietyKey(form, item, index);
    const firstRow = firstRows.get(varietyKey) ?? index;
    firstRows.set(varietyKey, firstRow);
    const subject =
      form.items.length > 1 ? item.itemName || `${index + 1}번째 품목` : "";
    const groups = salesReviewGroups(item.fieldReviews);
    for (const group of groups) {
      if (group.cause === "SHARED" && item.sharedQuantityId != null) continue;
      const nameOnly = group.fields.every(
        (field) => field === "ITEM_NAME" || field === "GENUS",
      );
      const reason = join([causeLabels[group.cause], ...group.reasons]);
      const same = nameOnly
        ? varieties.get(`${varietyKey}-${reason}`)
        : undefined;
      if (same?.action.kind === "confirm") {
        same.action.indices!.push(index);
        continue;
      }
      const anchor = group.fields.find(
        (field) =>
          form.salesType === "DIRECT" ||
          (field !== "UNIT_PRICE" && field !== "AMOUNT"),
      );
      const entry: SalesReviewEntry = {
        key: `${index}-${group.cause}-${group.fields[0]}`,
        subject: nameOnly && item.itemName ? "" : subject,
        label: groupLabel(group, (field) => itemValue(item, field)),
        reason,
        target:
          anchor &&
          salesReviewTarget(
            anchor,
            anchor === "ITEM_NAME" || anchor === "GENUS" ? firstRow : index,
          ),
        action: { kind: "confirm", fields: group.fields, indices: [index] },
      };
      if (nameOnly) varieties.set(`${varietyKey}-${reason}`, entry);
      entries.push(entry);
    }
    const shared = sharedQuantityOf(form, item);
    const sharedGroup = groups.find((group) => group.cause === "SHARED");
    if (
      shared &&
      !sharedDone.has(shared.id) &&
      (sharedGroup || shared.entered !== shared.quantity)
    ) {
      sharedDone.add(shared.id);
      const matched = shared.entered === shared.quantity;
      entries.push({
        key: `shared-${shared.id}`,
        subject: "",
        label: `함께 적힌 총수량 ${shared.quantity.toLocaleString()}개 · 나눈 수량 합 ${shared.entered.toLocaleString()}개`,
        reason: matched
          ? join(sharedGroup?.reasons ?? [])
          : "합이 총수량과 같아야 확인할 수 있습니다.",
        target: sharedGroup && salesReviewTarget("QUANTITY", index),
        action: { kind: "shared", id: shared.id, matched },
      });
    }
    for (const field of waitingRereadFields(item))
      entries.push({
        key: `${index}-reread-${field}`,
        subject,
        label: `${rereadItemLabels[field]} 다시 읽은 값`,
        reason: String(item.reread?.[field] || "빈칸"),
        action: { kind: "reread", index, field },
      });
  });
  return entries;
}

/** The items a thing to look at is about, in the order of the form. None: the slip itself. */
export function salesReviewItems(
  form: SalesSlipForm,
  { action }: SalesReviewEntry,
): number[] {
  if (action.kind === "confirm") return action.indices ?? [];
  if (action.kind === "reread")
    return action.index === null ? [] : [action.index];
  return form.items.flatMap((item, index) =>
    item.sharedQuantityId === action.id ? [index] : [],
  );
}

/** What is said about it at its item, where the label is not shown beside the reason. */
export function salesReviewLine({ action, label, reason }: SalesReviewEntry) {
  if (action.kind === "confirm") return reason;
  return action.kind === "shared" ? label : `${label} ${reason}`;
}

/** Number of things to look at, not of marked fields. */
export function salesReviewCount(form: SalesSlipForm) {
  return salesReviewEntries(form).length;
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
