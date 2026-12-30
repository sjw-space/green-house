import type { components } from "@/shared/api/generated/openapi";

type Schemas = components["schemas"];

export type AddedRowDraft = {
  auctionNumber: string;
  itemName: string;
  grade: string;
  quantity: string;
  unitPrice: string;
};

export const EMPTY_ADDED_ROW: AddedRowDraft = {
  auctionNumber: "",
  itemName: "",
  grade: "",
  quantity: "",
  unitPrice: "",
};

/** 합계와 중복을 미리 볼 값. 경매번호·수량·단가가 아직 온전하지 않으면 undefined. */
export function addedRowAmounts(draft: AddedRowDraft) {
  const auctionNumber = draft.auctionNumber.trim();
  const quantity = wholeNumber(draft.quantity);
  const unitPrice = wholeNumber(draft.unitPrice);
  if (!auctionNumber || !quantity || unitPrice === undefined) return undefined;
  return { auctionNumber, quantity, unitPrice };
}

/** 추가 요청에 보낼 값. 필수 칸이 비었으면 undefined. */
export function addedRowValues(draft: AddedRowDraft) {
  const amounts = addedRowAmounts(draft);
  const itemName = draft.itemName.trim();
  if (!amounts || !itemName) return undefined;
  return { ...amounts, itemName, grade: draft.grade.trim() || undefined };
}

function wholeNumber(value: string) {
  return /^\d+$/.test(value.trim()) ? Number(value) : undefined;
}

/** 같은 경매번호가 있어 추가할 수 없는 이유와 대신 할 일. */
export function existingRowMessage(
  existing: Schemas["ExistingAuctionResult"] | null | undefined,
) {
  if (!existing) return undefined;
  return existing.excluded
    ? "같은 경매번호의 제외한 줄이 있습니다. 새로 추가하지 말고 그 줄의 제외를 취소해 주세요."
    : "같은 경매번호의 줄이 이미 있습니다. 값이 다르면 그 줄을 정정해 주세요.";
}

/** 사유 · 바꾼 사람 · 날짜. */
export function rowChangeText(
  change: Schemas["CollectedRowChange"] | null | undefined,
) {
  return [
    change?.reason,
    [change?.changedBy, change?.changedAt?.slice(2, 10)]
      .filter(Boolean)
      .join(" "),
  ]
    .filter(Boolean)
    .join(" · ");
}
