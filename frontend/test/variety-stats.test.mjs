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
  readVarietyStatsRouteState,
  setVarietyStatsSearchParams,
  toVarietyStatsApiParams,
  varietyStatsFromList,
  varietyStatsKey,
} = await import("../src/features/analytics/lib/varietyStatsRouteState.ts");
const { DEFAULT_SALES_PERFORMANCE_STATE, readSalesPerformanceRouteState } =
  await import("../src/features/analytics/lib/salesPerformanceRouteState.ts");
const {
  bySalesTypeNote,
  failuresMayBeMissing,
  priceDifference,
  priceScale,
  weekLabel,
  weekRangeLabel,
  wholePercent,
} = await import("../src/features/analytics/lib/varietyStatsView.ts");
hooks.deregister();

const list = {
  ...DEFAULT_SALES_PERFORMANCE_STATE,
  groupBy: "VARIETY_SPEC",
  from: "2026-01-01",
  to: "2026-03-31",
  salesType: "AUCTION",
  auctionDateBasis: "AUCTION",
};

test("statistics start from the list conditions and leave them in the URL", () => {
  const params = new URLSearchParams(
    "groupBy=VARIETY_SPEC&from=2026-01-01&to=2026-03-31&salesType=AUCTION&auctionDateBasis=AUCTION",
  );
  const opened = varietyStatsFromList(list, 12, "-");
  setVarietyStatsSearchParams(params, opened);
  assert.deepEqual(readVarietyStatsRouteState(params), opened);

  setVarietyStatsSearchParams(params, {
    ...opened,
    salesType: "",
    from: "2026-02-01",
  });
  assert.equal(params.has("statsSalesType"), false);
  assert.deepEqual(readSalesPerformanceRouteState(params), list);
});

test("a missing or invalid variety is not a statistics screen", () => {
  assert.equal(readVarietyStatsRouteState(new URLSearchParams("")), null);
  assert.equal(
    readVarietyStatsRouteState(
      new URLSearchParams("statsVarietyId=abc&statsSpec=대"),
    ),
    null,
  );
});

test("the request keeps the list's auction bases and omits defaults", () => {
  const stats = varietyStatsFromList(list, 12, "2대");
  assert.equal(
    decodeURIComponent(toVarietyStatsApiParams(stats, list).toString()),
    "spec=2대&salesType=AUCTION&from=2026-01-01&to=2026-03-31&auctionDateBasis=AUCTION",
  );
  assert.equal(
    toVarietyStatsApiParams(
      varietyStatsFromList(DEFAULT_SALES_PERFORMANCE_STATE, 12, ""),
      DEFAULT_SALES_PERFORMANCE_STATE,
    ).toString(),
    "",
  );
});

test("the opened row is told apart by spec", () => {
  assert.equal(varietyStatsKey(12, ""), "12");
  assert.equal(varietyStatsKey(12, "-"), "12:-");
});

test("percentages never round to all or none", () => {
  assert.equal(wholePercent(13, 16), "81%");
  assert.equal(wholePercent(399, 400), "99%");
  assert.equal(wholePercent(1, 400), "1%");
  assert.equal(wholePercent(4, 4), "100%");
  assert.equal(wholePercent(0, 4), "0%");
  assert.equal(wholePercent(0, 0), "-");
});

test("price differences are signed and never minus zero", () => {
  assert.equal(priceDifference(107, 100), "+7%");
  assert.equal(priceDifference(97, 100), "-3%");
  assert.equal(priceDifference(99.9, 100), "0%");
  assert.equal(priceDifference(100, null), "");
});

test("prices share one scale", () => {
  const position = priceScale([
    { minUnitPrice: 100, maxUnitPrice: 200 },
    { minUnitPrice: 150, maxUnitPrice: 300 },
  ]);
  assert.deepEqual([100, 200, 300].map(position), [0, 50, 100]);
  assert.equal(priceScale([{ minUnitPrice: 5, maxUnitPrice: 5 }])(5), 50);
});

test("weeks are labelled by their Monday", () => {
  assert.equal(weekLabel("2026-01-26", false), "1/26");
  assert.equal(weekLabel("2026-01-05", true), "26.1.5");
  assert.equal(weekRangeLabel("2026-01-26"), "2026년 1월 26일 ~ 2월 1일");
});

test("notes leave out sales types without sales", () => {
  const labels = { DIRECT: "일반", AUCTION: "경매" };
  assert.equal(
    bySalesTypeNote(labels, { DIRECT: "10", AUCTION: "20" }),
    "일반 10 · 경매 20",
  );
  assert.equal(
    bySalesTypeNote(labels, { DIRECT: null, AUCTION: "20" }),
    "경매 20",
  );
  assert.equal(failuresMayBeMissing("2026-06-07"), true);
  assert.equal(failuresMayBeMissing("2026-06-08"), false);
});
