import assert from "node:assert/strict";
import test from "node:test";
import {
  attentionDetail,
  businessDayLabel,
  describeAttention,
  shortDate,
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

test("the business day is written with its weekday", () => {
  assert.equal(businessDayLabel("2026-12-30"), "12월 30일 (수)");
  assert.equal(businessDayLabel("2027-01-01"), "1월 1일 (금)");
});

test("short dates drop the year and keep a placeholder for missing dates", () => {
  assert.equal(shortDate("2026-12-14"), "12-14");
  assert.equal(shortDate(null), "-");
});

test("attention details say where the items are, and nothing when there are none", () => {
  const overview = {
    houses: [
      { houseNumber: 1, warningGroupCount: 2, abnormalGroupCount: 0 },
      { houseNumber: 2, warningGroupCount: 0, abnormalGroupCount: 1 },
      { houseNumber: 3, warningGroupCount: 1200, abnormalGroupCount: 3 },
    ],
    work: { inProgressCount: 2, plannedCount: 1 },
  };
  const detail = (type, count) =>
    attentionDetail({ type, severity: "INFO", count }, overview);
  assert.equal(detail("ABNORMAL_ORCHID_GROUPS", 4), "2동\u00a01 · 3동\u00a03");
  assert.equal(
    detail("WARNING_ORCHID_GROUPS", 1202),
    "1동\u00a02 · 3동\u00a01,200",
  );
  assert.equal(detail("OPEN_WORK_OPERATIONS", 3), "진행 2 · 예정 1");
  assert.equal(detail("OPEN_WORK_OPERATIONS", 0), "");
  assert.equal(detail("DRAFT_SALES_SLIPS", 0), "");
});
