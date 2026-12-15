import assert from "node:assert/strict";
import test from "node:test";
import {
  chartAxis,
  formatCompactWon,
  formatRate,
  genusColors,
  groupRowsByGenus,
  monthLabel,
  partialMonthNote,
  rankedRows,
  rowLabel,
} from "../src/features/analytics/lib/salesPerformanceView.ts";

test("row labels render unspecified values on the client", () => {
  assert.equal(rowLabel({ spec: null }, "GENUS_SPEC"), "미기재");
  assert.equal(rowLabel({ genus: null }, "GENUS"), "속 미기재");
  assert.equal(rowLabel({ salesType: "AUCTION" }, "SALES_TYPE"), "경매");
  assert.equal(rowLabel({ month: "2026-03" }, "MONTH"), "3월");
  assert.equal(monthLabel("2025-11", true), "2025년 11월");
});

test("ranked rows sort by the selected metric and keep response order on ties", () => {
  const rows = [
    { varietyName: "A", amount: 100, quantity: 1, averageUnitPrice: 100 },
    { varietyName: "B", amount: 300, quantity: 10, averageUnitPrice: 30 },
    { varietyName: "C", amount: 300, quantity: 0, averageUnitPrice: null },
  ];

  assert.deepEqual(
    rankedRows(rows, "AMOUNT").map((row) => row.varietyName),
    ["B", "C", "A"],
  );
  assert.deepEqual(
    rankedRows(rows, "QUANTITY").map((row) => row.varietyName),
    ["B", "A"],
  );
  assert.deepEqual(
    rankedRows(rows, "AVERAGE_UNIT_PRICE", 1).map((row) => row.varietyName),
    ["A"],
  );
});

test("genus sections keep response order and attach server subtotals", () => {
  const rows = [
    { genus: "덴드로비움", spec: "2대", amount: 10 },
    { genus: "카틀레야", spec: "2송이", amount: 5 },
    { genus: "카틀레야", spec: null, amount: 1 },
    { genus: null, spec: "1대", amount: 1 },
  ];
  const subtotals = [
    { genus: "덴드로비움", amount: 10, slipCount: 1 },
    { genus: "카틀레야", amount: 6, slipCount: 1 },
    { genus: null, amount: 1, slipCount: 1 },
  ];

  const sections = groupRowsByGenus(rows, subtotals);

  assert.deepEqual(
    sections.map((section) => [
      section.genus,
      section.rows.length,
      section.subtotal?.slipCount,
    ]),
    [
      ["덴드로비움", 1, 1],
      ["카틀레야", 2, 1],
      [null, 1, 1],
    ],
  );
});

test("genus colors follow first appearance and keep unspecified grey", () => {
  const colors = genusColors([
    { genus: "카틀레야" },
    { genus: null },
    { genus: "덴드로비움" },
    { genus: "카틀레야" },
  ]);

  assert.equal(colors.size, 3);
  assert.notEqual(colors.get("카틀레야"), colors.get("덴드로비움"));
  assert.equal(colors.get(null), "#8b968e");
});

test("compact won keeps 억 and 만 units", () => {
  assert.equal(formatCompactWon(123_456_789), "1억 2,346만");
  assert.equal(formatCompactWon(200_000_000), "2억");
  assert.equal(formatCompactWon(15_000), "2만");
  assert.equal(formatCompactWon(4_000), "4,000원");
  assert.equal(formatCompactWon(-30_000), "-3만");
});

test("partial month notes describe the covered days", () => {
  assert.equal(
    partialMonthNote("2026-12", "2026-01-01", "2026-12-15"),
    "15일까지",
  );
  assert.equal(
    partialMonthNote("2026-01", "2026-01-10", "2026-12-15"),
    "10일부터",
  );
  assert.equal(
    partialMonthNote("2026-03", "2026-03-02", "2026-03-20"),
    "2일부터 20일까지",
  );
});

test("commission rate renders as a percentage", () => {
  assert.equal(formatRate(0.07), "7%");
  assert.equal(formatRate(0.075), "7.5%");
  assert.equal(formatRate(undefined), "");
});

test("chart axis uses unit captions instead of decimal suffixes", () => {
  const amount = chartAxis("AMOUNT");
  assert.equal(amount.unit, "단위: 만 원");
  assert.equal(amount.format(240_000_000), "24,000");
  assert.equal(chartAxis("QUANTITY").format(1234), "1,234");
  assert.equal(chartAxis("AVERAGE_UNIT_PRICE").unit, "단위: 원");
});
