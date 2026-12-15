import assert from "node:assert/strict";
import test from "node:test";
import {
  auctionReviewLabel,
  auctionStageLabel,
  auctionStageOptions,
  auctionStageTone,
} from "../src/features/sales/lib/auctionDisplay.ts";

test("every lot stage has a label and filter option", () => {
  assert.deepEqual(
    auctionStageOptions.map(([stage]) => stage),
    ["AWAITING_AUCTION", "REAUCTION_WAITING", "RETURN_PENDING", "CLOSED"],
  );
  assert.equal(auctionStageLabel("CLOSED"), "종결");
  assert.equal(auctionStageTone("RETURN_PENDING"), "orange");
});

test("unknown stage strings from slip summaries are shown as given", () => {
  assert.equal(auctionStageLabel("미상"), "미상");
  assert.equal(auctionStageTone("미상"), "gray");
  assert.equal(auctionStageLabel("hasOwnProperty"), "hasOwnProperty");
});

test("an expired auction window reads as an inferred return", () => {
  assert.equal(
    auctionReviewLabel({ reviewType: "WINDOW_EXPIRED" }),
    "반환 추정(경매 기간 만료)",
  );
  assert.equal(
    auctionReviewLabel({ reviewType: "QUANTITY_MISMATCH" }),
    "수량 불일치",
  );
});
