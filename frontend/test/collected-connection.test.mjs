import assert from "node:assert/strict";
import test from "node:test";
import {
  blockerCards,
  correctionDraft,
  correctionValues,
  isStaleConnection,
  relinkIssueMessage,
} from "../src/features/sales/lib/collectedConnection.ts";

test("every server reason becomes a card that leads to what must be undone", () => {
  const cards = blockerCards([
    { reason: "RETURN_ARRIVAL", lotId: 3, arrivalDate: "2026-03-21" },
    { reason: "FARM_RETURN_DECIDED", lotId: 4 },
    { reason: "DISPOSAL_DECIDED", lotId: 5 },
    { reason: "PROCEEDS_LINKED", lotId: 3, proceedsId: 9 },
  ]);
  assert.equal(new Set(cards.map((card) => card.key)).size, 4);
  assert.match(cards[0].text, /3월 21일에 농장으로/);
  assert.deepEqual(
    cards.map(({ target }) => target?.lotId),
    [3, 4, 5, undefined],
  );
  assert.match(cards[3].text, /#9/);
});

test("an arrival without a date reads as a sentence", () => {
  const [card] = blockerCards([{ reason: "RETURN_ARRIVAL", lotId: 3 }]);
  assert.match(card.text, /품목은 농장으로 돌아온/);
});

test("only a changed link asks for a refresh", () => {
  assert.equal(isStaleConnection({ code: "COLLECTED_RESULT_CHANGED" }), true);
  assert.equal(isStaleConnection({ code: "CONCURRENT_MODIFICATION" }), true);
  assert.equal(
    isStaleConnection({ code: "COLLECTED_RESULT_RELINK_BLOCKED" }),
    false,
  );
  assert.equal(isStaleConnection(null), false);
});

test("a correction keeps every reading, including the memo it does not show as changed", () => {
  const draft = correctionDraft({
    itemName: "하늘별",
    grade: "상",
    quantity: 32,
    unitPrice: 11000,
    saleAmount: 352000,
    memo: "2송이",
  });
  assert.deepEqual(correctionValues({ ...draft, quantity: "12" }), {
    itemName: "하늘별",
    grade: "상",
    memo: "2송이",
    shipmentDate: undefined,
    quantity: 12,
    unitPrice: 11000,
    saleAmount: 352000,
  });
});

test("unfinished values are not sent", () => {
  const draft = correctionDraft({
    itemName: "하늘별",
    quantity: 1,
    saleAmount: 0,
  });
  assert.equal(correctionValues(draft)?.unitPrice, undefined);
  for (const change of [
    { quantity: "" },
    { quantity: "0" },
    { quantity: "1.5" },
    { unitPrice: "-1" },
    { saleAmount: "" },
    { itemName: " " },
  ])
    assert.equal(correctionValues({ ...draft, ...change }), undefined);
});

test("a refused relink tells how to save the values alone", () => {
  assert.match(relinkIssueMessage("QUANTITY_EXCEEDED"), /다시 연결을 끄면/);
});
