import assert from "node:assert/strict";
import test from "node:test";
import {
  addedRowAmounts,
  addedRowValues,
  EMPTY_ADDED_ROW,
  existingRowMessage,
  rowChangeText,
} from "../src/features/sales/lib/collectedRows.ts";
import {
  resultDocuments,
  resultStatusFilters,
} from "../src/features/sales/ui/auction/collectedAuctionDetailView.ts";
import {
  rowKey,
  rowPlace,
  rowStatus,
} from "../src/features/sales/ui/auction/collectedAuctionDisplay.ts";

const typed = {
  ...EMPTY_ADDED_ROW,
  auctionNumber: " 10-4 ",
  itemName: " 은빛고래 ",
  quantity: "20",
  unitPrice: "6000",
};

test("an added row is sent once every required field is whole", () => {
  assert.deepEqual(addedRowValues(typed), {
    auctionNumber: "10-4",
    itemName: "은빛고래",
    grade: undefined,
    quantity: 20,
    unitPrice: 6000,
  });
  // The effect is shown before the variety is typed.
  assert.ok(addedRowAmounts({ ...typed, itemName: "" }));
  assert.equal(addedRowValues({ ...typed, itemName: " " }), undefined);
  for (const wrong of [
    { quantity: "0" },
    { quantity: "1.5" },
    { unitPrice: "" },
    { auctionNumber: " " },
  ])
    assert.equal(addedRowAmounts({ ...typed, ...wrong }), undefined);
  // 0 is a failed auction.
  assert.equal(addedRowValues({ ...typed, unitPrice: "0" })?.unitPrice, 0);
});

test("a number that is taken says what to do instead", () => {
  assert.equal(existingRowMessage(null), undefined);
  assert.match(
    existingRowMessage({ resultId: 1, excluded: true }),
    /제외를 취소/,
  );
  assert.match(existingRowMessage({ resultId: 1, excluded: false }), /정정/);
});

test("a change made by hand reads as reason, person and day", () => {
  const change = { reason: "두 번 읽음", changedAt: "2026-03-21T10:00:00" };
  assert.equal(
    rowChangeText({ ...change, changedBy: "작업자" }),
    "두 번 읽음 · 작업자 26-03-21",
  );
  assert.equal(rowChangeText(change), "두 번 읽음 · 26-03-21");
  assert.equal(rowChangeText(null), "");
});

test("added rows have no place on a sheet and are told apart by id", () => {
  const read = { documentId: "fax", pageNumber: 1, rowNumber: 2, resultId: 5 };
  const added = { resultId: 6, added: true, status: "MATCH_PENDING" };
  assert.equal(rowKey(read), "fax/1/2");
  assert.notEqual(rowKey(added), rowKey({ ...added, resultId: 7 }));
  assert.equal(rowPlace(added), "직접 추가한 줄");
  assert.deepEqual([...resultDocuments([added, read]).keys()], ["fax"]);
  assert.equal(rowStatus(added)?.text, "직접 추가 · 대기");
  assert.equal(rowStatus({ ...added, status: "EXCLUDED" })?.text, "제외됨");
});

test("excluded rows count only in their own tab and in the whole list", () => {
  const group = { resultCount: 4, pendingCount: 1, excludedCount: 1 };
  const tabs = resultStatusFilters(group, "");
  assert.equal(tabs[0].count, 5);
  assert.deepEqual(tabs.at(-1), { value: "EXCLUDED", count: 1 });
  const none = { ...group, excludedCount: 0 };
  assert.equal(resultStatusFilters(none, "").length, 4);
  // The tab does not disappear under the person who restored its last row.
  assert.equal(resultStatusFilters(none, "EXCLUDED").length, 5);
});
