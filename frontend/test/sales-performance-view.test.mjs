import assert from "node:assert/strict";
import test from "node:test";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";

// Resolves the app's "@/" alias and extensionless imports, as the bundler does.
const src = new URL("../src/", import.meta.url);
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    let target = specifier;
    if (specifier.startsWith("@/"))
      target = new URL(specifier.slice(2), src).href;
    else if (specifier.startsWith("."))
      target = new URL(specifier, context.parentURL).href;
    else return nextResolve(specifier, context);
    if (/\.[a-z]+$/i.test(target)) return nextResolve(target, context);
    const file = [`${target}.ts`, `${target}/index.ts`].find((candidate) =>
      existsSync(new URL(candidate)),
    );
    return nextResolve(file ?? target, context);
  },
});
const {
  chartAxis,
  formatCompactWon,
  formatRate,
  genusColors,
  groupRowsByVariety,
  monthLabel,
  partialMonthNote,
  rankedRows,
  rowLabel,
  sortByMetric,
} = await import("../src/features/analytics/lib/salesPerformanceView.ts");
hooks.deregister();

test("row labels render unspecified values on the client", () => {
  assert.equal(
    rowLabel({ varietyName: "가", spec: null }, "VARIETY_SPEC"),
    "가 미기재",
  );
  assert.equal(rowLabel({ spec: "2대" }, "VARIETY_SPEC"), "품종 미연결 2대");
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

test("a table sorted by a metric keeps its empty rows, also for rows inside something", () => {
  const rows = [
    { varietyName: "A", amount: 0 },
    { varietyName: "B", amount: 100 },
    { varietyName: "C", amount: 100 },
  ];
  const names = (sorted) => sorted.map((row) => row.varietyName).join("");
  assert.equal(names(sortByMetric(rows, "AMOUNT")), "BCA");
  assert.equal(names(rows), "ABC");
  const sections = rows.map((row) => ({ rows: [row] }));
  assert.equal(
    names(
      sortByMetric(sections, "AMOUNT", (section) => section.rows[0]).map(
        (section) => section.rows[0],
      ),
    ),
    "BCA",
  );
});

test("variety sections keep response order and attach server subtotals", () => {
  const row = (varietyId, spec, amount) => ({
    varietyId,
    varietyName: varietyId === null ? null : `품종${varietyId}`,
    genus: varietyId === null ? null : "카틀레야",
    spec,
    amount,
    quantity: amount,
  });
  const sections = groupRowsByVariety(
    [row(2, "2송이", 5), row(2, null, 1), row(1, "대", 4), row(null, "상", 1)],
    [row(2, null, 6), row(1, null, 4), row(null, null, 1)],
  );

  assert.deepEqual(
    sections.map((section) => [
      section.varietyName,
      section.genus,
      section.rows.length,
      section.subtotal?.amount,
      section.single,
    ]),
    [
      ["품종2", "카틀레야", 2, 6, false],
      ["품종1", "카틀레야", 1, 4, true],
      [null, null, 1, 1, true],
    ],
  );
});

test("a variety cut to one row keeps its larger subtotal apart", () => {
  const [section] = groupRowsByVariety(
    [{ varietyId: 1, spec: "대", amount: 4, quantity: 4 }],
    [{ varietyId: 1, spec: null, amount: 9, quantity: 9 }],
  );
  assert.equal(section.single, false);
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
