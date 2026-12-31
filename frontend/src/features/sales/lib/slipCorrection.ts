import type { SalesSlip } from "@/entities/farm/types";
import type { components } from "@/shared/api/generated/openapi";
import type { BlockerCard } from "./collectedConnection";

type Schemas = components["schemas"];
type State = Schemas["SalesSlipCorrectionStateResponse"];
type Blocker = NonNullable<State["blockers"]>[number];
type Lock = NonNullable<State["addLock"]>;
type Issue = Schemas["SalesSlipCorrectionIssue"];
export type SlipCorrectionInput = Schemas["SalesSlipCorrectionInput"];
export type SlipCorrectionChange = Schemas["SalesSlipCorrectionChange"];

export type SlipCorrectionRow = {
  key: string;
  /** Left out for a row added in this window. */
  itemId?: number;
  varietyId: string;
  itemName: string;
  genus: string;
  spec: string;
  unit: string;
  boxes: string;
  quantity: string;
  unitPrice: string;
  memo: string;
  /** Taken off the slip, but still shown so it can be put back. */
  removed: boolean;
};

export type SlipCorrectionDraft = {
  saleDate: string;
  memo: string;
  internalMemo: string;
  rows: SlipCorrectionRow[];
};

export function slipCorrectionDraft(slip: SalesSlip): SlipCorrectionDraft {
  return {
    saleDate: slip.saleDate,
    memo: slip.memo ?? "",
    internalMemo: slip.internalMemo ?? "",
    rows: slip.items.map((item) => ({
      key: `item-${item.id}`,
      itemId: item.id,
      varietyId: item.varietyId?.toString() ?? "",
      itemName: item.itemName,
      genus: item.genus ?? "",
      spec: item.spec ?? "",
      unit: item.unit?.toString() ?? "",
      boxes: item.boxes?.toString() ?? "",
      quantity: item.quantity.toString(),
      unitPrice: item.unitPrice.toString(),
      memo: item.memo ?? "",
      removed: false,
    })),
  };
}

export function emptySlipCorrectionRow(key: string): SlipCorrectionRow {
  return {
    key,
    varietyId: "",
    itemName: "",
    genus: "",
    spec: "",
    unit: "",
    boxes: "",
    quantity: "",
    unitPrice: "",
    memo: "",
    removed: false,
  };
}

/** Rows that stay on the slip, in the order they are sent; `itemIndex` of an issue counts these. */
export function keptRows(draft: SlipCorrectionDraft) {
  return draft.rows.filter((row) => !row.removed);
}

/** 서버에 보낼 값. 필수 칸이 비었거나 숫자가 아니면 undefined. */
export function slipCorrectionInput(
  draft: SlipCorrectionDraft,
  slip: Pick<SalesSlip, "correctionCount" | "salesType">,
): SlipCorrectionInput | undefined {
  const direct = slip.salesType === "DIRECT";
  const rows = keptRows(draft);
  const complete =
    draft.saleDate !== "" &&
    rows.length > 0 &&
    rows.every(
      (row) =>
        (row.itemId != null || row.varietyId !== "") &&
        whole(row.quantity, 1) &&
        (row.unit.trim() === "" || whole(row.unit, 1)) &&
        (row.boxes.trim() === "" || whole(row.boxes, 1)) &&
        (!direct || whole(row.unitPrice, 0)),
    );
  if (!complete) return undefined;
  return {
    correctionCount: slip.correctionCount,
    saleDate: draft.saleDate,
    memo: draft.memo.trim() || null,
    internalMemo: draft.internalMemo.trim() || null,
    items: rows.map((row) => ({
      itemId: row.itemId ?? null,
      varietyId: optionalNumber(row.varietyId),
      spec: row.spec.trim() || null,
      unit: optionalNumber(row.unit),
      boxes: optionalNumber(row.boxes),
      quantity: Number(row.quantity),
      ...(direct ? { unitPrice: Number(row.unitPrice) } : {}),
      memo: row.memo.trim() || null,
    })),
  };
}

/** The farm's own note is saved without a reason and is not part of the correction history. */
export function onlyInternalMemoChanged(
  draft: SlipCorrectionDraft,
  original: SlipCorrectionDraft,
) {
  return (
    draft.internalMemo !== original.internalMemo &&
    JSON.stringify({ ...draft, internalMemo: original.internalMemo }) ===
      JSON.stringify(original)
  );
}

const MAX_INTEGER = 2_147_483_647;

function whole(value: string, minimum: number) {
  const text = value.trim();
  return (
    /^\d+$/.test(text) && Number(text) >= minimum && Number(text) <= MAX_INTEGER
  );
}

function optionalNumber(value: string) {
  return value.trim() === "" ? null : Number(value);
}

const REFRESH = { kind: "refresh", label: "새로고침" } as const;

export const STALE_SLIP_CARD: BlockerCard = {
  key: "stale",
  label: "다른 사람이 먼저 바꿈",
  text: "보고 있는 동안 이 전표가 정정되었습니다. 새 내용을 확인한 뒤 다시 해주세요.",
  target: REFRESH,
};

const blockerCard: Record<Blocker, Omit<BlockerCard, "key">> = {
  NOT_COMPLETED: {
    label: "완료된 전표가 아님",
    text: "출고·출하가 완료된 전표만 정정합니다. 작성 중인 전표는 전표 수정에서 고칩니다.",
    target: REFRESH,
  },
  // The payment screens are switched off (SALES_TABS.payments), so there is no place to send to.
  PAYMENT_ALLOCATED: {
    label: "입금이 연결됨",
    text: "이 전표에 입금이 연결되어 있습니다. 입금 연결을 먼저 취소해야 하는데, 수납 관리 화면을 아직 쓰지 않아 지금은 고칠 수 없습니다.",
  },
  COMMERCIAL_CHANGE_ACTIVE: {
    label: "가격 조정·반품이 있음",
    text: "가격 조정이나 반품을 먼저 취소해야 원래 수량과 단가를 고칠 수 있습니다. 전표 상세의 가격 조정 및 반품에서 처리를 취소하세요.",
  },
  AMOUNT_REVIEW_REQUIRED: {
    label: "금액 확인이 필요함",
    text: "이 전표의 금액이나 입금 기록에 확인할 것이 남아 있습니다. 확인이 끝난 뒤 고칠 수 있습니다.",
  },
  SHIPMENT_MISSING: {
    label: "출하 기록이 없음",
    text: "이 전표와 이어진 경매 출하 기록이 없는 품목이 있어 고칠 수 없습니다.",
  },
};

/** 날짜와 품목 값을 정정할 수 없는 이유와 먼저 할 일. */
export function slipBlockerCards(blockers: Blocker[] = []): BlockerCard[] {
  return blockers.map((blocker) => ({ key: blocker, ...blockerCard[blocker] }));
}

/** 전표가 이미 다르게 바뀌어 다시 읽어야 하는 오류. */
export function isStaleSlip(error: unknown) {
  const code = (error as { code?: string } | null)?.code;
  return (
    code === "SALES_SLIP_CORRECTION_STALE" || code === "CONCURRENT_MODIFICATION"
  );
}

/** 표 아래에 적는, 잠긴 칸이 있는 이유. 같은 이유는 한 번만 적는다. */
export function slipLockNotes(state: State): string[] {
  const items = state.items ?? [];
  const locks = new Set<Lock | null | undefined>([
    state.dateLock,
    ...items.flatMap((item) => [
      item.quantityLock,
      item.varietyLock,
      item.specLock,
      item.removeLock,
    ]),
  ]);
  const date = state.dateLock === "RESULT_LINKED" ? "출하일과 " : "";
  const settledDate = state.dateLock === "FOLLOW_UP_SETTLED" ? "출하일과 " : "";
  return [
    locks.has("RESULT_LINKED") &&
      `${date}연결된 품목의 품종·규격은 경매 결과 화면에서 연결을 먼저 취소해야 고칠 수 있습니다.`,
    locks.has("FOLLOW_UP_SETTLED") &&
      `남은 수량을 농장 반환이나 경매장 처리로 정한 품목은 ${settledDate}수량을 고칠 수 없습니다.`,
    locks.has("STOCK_ALLOCATED") &&
      "난 묶음에서 나간 품목은 재고도 함께 바뀌므로 품종과 수량을 고칠 수 없습니다.",
    locks.has("HISTORY_RECORDED") &&
      "경매 처리 기록이 있는 품목은 뺄 수 없습니다.",
  ].filter((note) => note !== false);
}

const lockReasons: Record<Lock, string> = {
  RESULT_LINKED: "경매 결과 연결을 먼저 취소하세요.",
  FOLLOW_UP_SETTLED: "남은 수량의 처리가 이미 정해졌습니다.",
  HISTORY_RECORDED: "경매 처리 기록이 있습니다.",
  STOCK_ALLOCATED: "난 묶음에서 나간 전표입니다.",
  DIRECT_SALE: "일반 판매 전표는 품목을 추가하거나 뺄 수 없습니다.",
};

const issueSubjects: Record<
  Exclude<Issue["code"], "QUANTITY_BELOW_LINKED" | undefined>,
  string
> = {
  DATE_LOCKED: "출하일을 고칠 수 없습니다.",
  ADD_LOCKED: "품목을 추가할 수 없습니다.",
  REMOVE_LOCKED: "뺄 수 없습니다.",
  VARIETY_LOCKED: "품종을 고칠 수 없습니다.",
  SPEC_LOCKED: "규격을 고칠 수 없습니다.",
  QUANTITY_LOCKED: "수량을 고칠 수 없습니다.",
};

/** 이대로는 저장할 수 없는 이유 한 줄. */
export function slipIssueMessage(issue: Issue, draft: SlipCorrectionDraft) {
  const row =
    issue.itemId == null
      ? undefined
      : draft.rows.find((candidate) => candidate.itemId === issue.itemId);
  const name = row ? `${itemLabel(row)}: ` : "";
  if (issue.code === "QUANTITY_BELOW_LINKED")
    return `${name}${count(issue.minimumQuantity)}분이 이미 연결됐습니다. 더 줄이려면 연결을 먼저 취소하세요.`;
  return [
    name + (issue.code ? issueSubjects[issue.code] : "저장할 수 없습니다."),
    issue.lock ? lockReasons[issue.lock] : "",
  ]
    .join(" ")
    .trim();
}

export function itemLabel(item: {
  itemName?: string | null;
  spec?: string | null;
}) {
  return [item.itemName, item.spec].filter(Boolean).join(" ");
}

const fieldLabels: Record<
  Exclude<NonNullable<SlipCorrectionChange["field"]>, "SALE_DATE">,
  string
> = {
  VARIETY: "품종",
  SPEC: "규격",
  UNIT: "단위",
  BOXES: "상자",
  QUANTITY: "수량",
  UNIT_PRICE: "단가",
  SLIP_MEMO: "메모",
  ITEM_MEMO: "메모",
};

export function isMemoChange({ field }: SlipCorrectionChange) {
  return field === "SLIP_MEMO" || field === "ITEM_MEMO";
}

/** 정정 이력 한 줄. 추가·빼기는 전후 값 대신 `summary`로 적는다. */
export function slipChangeLine(
  change: SlipCorrectionChange,
  salesType: SalesSlip["salesType"],
): { name: string; before: string; after: string; summary?: string } {
  const item = itemLabel(change);
  const before = changeValue(change, change.before);
  const after = changeValue(change, change.after);
  if (change.kind === "ADDED")
    return { name: item, before, after, summary: `${after}분 추가` };
  if (change.kind === "REMOVED")
    return { name: item, before, after, summary: `${before}분 뺌` };
  const field =
    change.field === "SALE_DATE"
      ? saleDateLabel(salesType)
      : change.field
        ? fieldLabels[change.field]
        : "";
  return { name: `${item} ${field}`.trim(), before, after };
}

export function saleDateLabel(salesType: SalesSlip["salesType"]) {
  return salesType === "AUCTION" ? "출하일" : "판매일";
}

function changeValue(
  { field }: SlipCorrectionChange,
  value: string | null | undefined,
) {
  if (value == null || value === "") return "없음";
  if (field === "SALE_DATE") return value.slice(2);
  return field === "VARIETY" || field === "SPEC" || isMemoChange({ field })
    ? value
    : count(value);
}

function count(value: string | number | null | undefined) {
  return Number(value ?? 0).toLocaleString("ko-KR");
}
