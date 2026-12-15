import assert from "node:assert/strict";
import test from "node:test";
import {
  describeAttention,
  shortDate,
  statusShares,
} from "../src/features/dashboard/lib/dashboardView.ts";

test("attention keeps the server severity and mutes empty items", () => {
  assert.deepEqual(
    describeAttention({
      type: "AUCTION_REVIEW_REQUIRED",
      severity: "CRITICAL",
      count: 2,
    }),
    { label: "경매 결과 검수", unit: "건", badge: "긴급", tone: "critical" },
  );
  assert.equal(
    describeAttention({
      type: "AUCTION_RETURN_PENDING",
      severity: "WARNING",
      count: 0,
    }).tone,
    "muted",
  );
});

test("status shares follow normal, warning, abnormal order", () => {
  const farm = {
    houseCount: 1,
    physicalBedCount: 1,
    bedZoneCount: 1,
    orchidGroupCount: 4,
    totalQuantity: 10,
    normalGroupCount: 2,
    warningGroupCount: 1,
    abnormalGroupCount: 1,
  };
  assert.deepEqual(statusShares(farm), [0.5, 0.25, 0.25]);
  assert.equal(
    statusShares({
      ...farm,
      normalGroupCount: 0,
      warningGroupCount: 0,
      abnormalGroupCount: 0,
    }),
    null,
  );
});

test("short dates drop the year and keep a placeholder for missing dates", () => {
  assert.equal(shortDate("2026-12-14"), "12-14");
  assert.equal(shortDate(null), "-");
});
