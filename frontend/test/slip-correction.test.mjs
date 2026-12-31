import assert from "node:assert/strict";
import test from "node:test";
import {
  emptySlipCorrectionRow,
  isStaleSlip,
  onlyInternalMemoChanged,
  slipBlockerCards,
  slipChangeLine,
  slipCorrectionDraft,
  slipCorrectionInput,
  slipIssueMessage,
  slipLockNotes,
} from "../src/features/sales/lib/slipCorrection.ts";

const slip = {
  salesType: "AUCTION",
  correctionCount: 2,
  saleDate: "2026-03-16",
  memo: "오후 상차",
  internalMemo: null,
  items: [
    {
      id: 5,
      varietyId: 9,
      itemName: "하늘별",
      genus: "가상속",
      spec: "상",
      unit: 4,
      boxes: 25,
      quantity: 100,
      unitPrice: 0,
    },
    {
      id: 6,
      varietyId: null,
      itemName: "은빛고래",
      genus: null,
      spec: null,
      unit: null,
      boxes: null,
      quantity: 30,
      unitPrice: 0,
    },
  ],
};

test("the untouched draft sends the slip as it is", () => {
  assert.deepEqual(slipCorrectionInput(slipCorrectionDraft(slip), slip), {
    correctionCount: 2,
    saleDate: "2026-03-16",
    memo: "오후 상차",
    internalMemo: null,
    items: [
      {
        itemId: 5,
        varietyId: 9,
        spec: "상",
        unit: 4,
        boxes: 25,
        quantity: 100,
        memo: null,
      },
      {
        itemId: 6,
        varietyId: null,
        spec: null,
        unit: null,
        boxes: null,
        quantity: 30,
        memo: null,
      },
    ],
  });
});

test("only a direct sale sends unit prices, and zero is a price", () => {
  const direct = { ...slip, salesType: "DIRECT" };
  const draft = slipCorrectionDraft(direct);
  assert.equal(slipCorrectionInput(draft, direct).items[0].unitPrice, 0);
  draft.rows[0].unitPrice = "";
  assert.equal(slipCorrectionInput(draft, direct), undefined);
});

test("removed rows are left out and an added row needs a variety", () => {
  const draft = slipCorrectionDraft(slip);
  draft.rows[1].removed = true;
  const added = { ...emptySlipCorrectionRow("new-1"), quantity: "15" };
  draft.rows.push(added);
  assert.equal(slipCorrectionInput(draft, slip), undefined);
  added.varietyId = "12";
  assert.deepEqual(
    slipCorrectionInput(draft, slip).items.map(({ itemId }) => itemId),
    [5, null],
  );
});

test("values that are not whole numbers in range are not sent", () => {
  for (const [field, value] of [
    ["quantity", ""],
    ["quantity", "0"],
    ["quantity", "1.5"],
    ["quantity", "2147483648"],
    ["boxes", "0"],
    ["unit", "-1"],
  ]) {
    const draft = slipCorrectionDraft(slip);
    draft.rows[0][field] = value;
    assert.equal(slipCorrectionInput(draft, slip), undefined, field + value);
  }
  const draft = slipCorrectionDraft(slip);
  draft.rows.forEach((row) => (row.removed = true));
  assert.equal(slipCorrectionInput(draft, slip), undefined);
});

test("every reason for a blocked slip has its own card", () => {
  const cards = slipBlockerCards([
    "NOT_COMPLETED",
    "PAYMENT_ALLOCATED",
    "COMMERCIAL_CHANGE_ACTIVE",
    "AMOUNT_REVIEW_REQUIRED",
    "SHIPMENT_MISSING",
  ]);
  assert.equal(new Set(cards.map(({ label }) => label)).size, 5);
  assert.equal(slipBlockerCards(undefined).length, 0);
});

test("a lock is explained once, with the date only when the date is locked", () => {
  const item = {
    quantityLock: null,
    varietyLock: "RESULT_LINKED",
    specLock: "RESULT_LINKED",
    removeLock: "RESULT_LINKED",
  };
  const locked = slipLockNotes({
    dateLock: "RESULT_LINKED",
    items: [item, item],
  });
  assert.equal(locked.length, 1);
  assert.match(locked[0], /^출하일과 연결된 품목/);
  assert.match(slipLockNotes({ items: [item] })[0], /^연결된 품목/);
  assert.deepEqual(
    slipLockNotes({
      addLock: "DIRECT_SALE",
      items: [{ removeLock: "DIRECT_SALE" }],
    }),
    [],
  );
});

test("a problem names the item it is about", () => {
  const draft = slipCorrectionDraft(slip);
  assert.equal(
    slipIssueMessage(
      { code: "QUANTITY_BELOW_LINKED", itemId: 5, minimumQuantity: 1092 },
      draft,
    ),
    "하늘별 상: 1,092분이 이미 연결됐습니다. 더 줄이려면 연결을 먼저 취소하세요.",
  );
  assert.equal(
    slipIssueMessage({ code: "DATE_LOCKED", lock: "RESULT_LINKED" }, draft),
    "출하일을 고칠 수 없습니다. 경매 결과 연결을 먼저 취소하세요.",
  );
});

test("history lines read as before and after, additions and removals as one amount", () => {
  const item = { itemName: "하늘별", spec: "상", field: "QUANTITY" };
  assert.deepEqual(
    slipChangeLine(
      { kind: "CHANGED", ...item, before: "1100", after: "1112" },
      "AUCTION",
    ),
    { name: "하늘별 상 수량", before: "1,100", after: "1,112" },
  );
  assert.equal(
    slipChangeLine({ kind: "ADDED", ...item, after: "15" }, "AUCTION").summary,
    "15분 추가",
  );
  assert.equal(
    slipChangeLine({ kind: "REMOVED", ...item, before: "30" }, "AUCTION")
      .summary,
    "30분 뺌",
  );
  const date = {
    kind: "CHANGED",
    field: "SALE_DATE",
    before: "2026-03-15",
    after: "2026-03-16",
  };
  assert.deepEqual(slipChangeLine(date, "DIRECT"), {
    name: "판매일",
    before: "26-03-15",
    after: "26-03-16",
  });
  assert.equal(
    slipChangeLine(
      { kind: "CHANGED", ...item, field: "SPEC", before: null, after: "1호" },
      "AUCTION",
    ).before,
    "없음",
  );
});

test("an overtaken slip is told apart from other refusals", () => {
  assert.equal(isStaleSlip({ code: "SALES_SLIP_CORRECTION_STALE" }), true);
  assert.equal(isStaleSlip({ code: "SALES_SLIP_CORRECTION_BLOCKED" }), false);
  assert.equal(isStaleSlip(null), false);
});

test("only the internal memo is saved without a correction", () => {
  const original = slipCorrectionDraft(slip);
  const noted = { ...original, internalMemo: "서류와 다름" };
  assert.equal(onlyInternalMemoChanged(original, original), false);
  assert.equal(onlyInternalMemoChanged(noted, original), true);
  assert.equal(
    onlyInternalMemoChanged({ ...noted, memo: "" }, original),
    false,
  );
  const rows = [{ ...original.rows[0], memo: "꽃대 짧음" }, original.rows[1]];
  assert.equal(onlyInternalMemoChanged({ ...noted, rows }, original), false);
});

test("a corrected memo is told apart from a number", () => {
  assert.deepEqual(
    slipChangeLine(
      {
        kind: "CHANGED",
        itemId: 5,
        itemName: "하늘별",
        spec: "상",
        field: "ITEM_MEMO",
        before: null,
        after: "10",
      },
      "AUCTION",
    ),
    { name: "하늘별 상 메모", before: "없음", after: "10" },
  );
});
