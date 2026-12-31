import assert from "node:assert/strict";
import test from "node:test";
import {
  activePeriodPreset,
  DEFAULT_SALES_PERFORMANCE_STATE,
  periodPresetRange,
  readSalesPerformanceRouteState,
  toSalesPerformanceSearchParams,
} from "../src/features/analytics/lib/salesPerformanceRouteState.ts";

function reader(query) {
  return new URLSearchParams(query);
}

test("empty URL resolves to server defaults", () => {
  assert.deepEqual(
    readSalesPerformanceRouteState(reader("")),
    DEFAULT_SALES_PERFORMANCE_STATE,
  );
  assert.equal(
    toSalesPerformanceSearchParams(DEFAULT_SALES_PERFORMANCE_STATE).toString(),
    "",
  );
});

test("valid single-value conditions round-trip through the URL", () => {
  const query =
    "from=2026-01-01&to=2026-06-30&groupBy=VARIETY_SPEC&auctionDateBasis=AUCTION" +
    "&auctionAmount=NET_OF_COMMISSION&salesType=AUCTION&partnerId=7&varietyId=12&genus=카틀레야";
  const state = readSalesPerformanceRouteState(reader(query));

  assert.deepEqual(state, {
    from: "2026-01-01",
    to: "2026-06-30",
    groupBy: "VARIETY_SPEC",
    auctionDateBasis: "AUCTION",
    auctionAmount: "NET_OF_COMMISSION",
    salesType: "AUCTION",
    partnerId: "7",
    varietyId: "12",
    genus: "카틀레야",
  });
  assert.deepEqual(
    readSalesPerformanceRouteState(toSalesPerformanceSearchParams(state)),
    state,
  );
});

test("invalid values fall back to defaults instead of reaching the API", () => {
  const state = readSalesPerformanceRouteState(
    reader(
      "from=2026-02-30&to=26-01-01&groupBy=GENUS_SPEC&auctionDateBasis=x" +
        "&auctionAmount=NET&salesType=RETAIL&partnerId=0&varietyId=abc&genus=%20",
    ),
  );

  assert.deepEqual(state, DEFAULT_SALES_PERFORMANCE_STATE);
});

test("default values are omitted from the URL", () => {
  const params = toSalesPerformanceSearchParams({
    ...DEFAULT_SALES_PERFORMANCE_STATE,
    groupBy: "MONTH",
    auctionAmount: "GROSS",
    salesType: "DIRECT",
  });

  assert.equal(params.toString(), "salesType=DIRECT");
});

test("period presets start on month or year boundaries and end on the business date", () => {
  assert.deepEqual(periodPresetRange("THIS_MONTH", "2026-12-15"), {
    from: "2026-12-01",
    to: "2026-12-15",
  });
  assert.deepEqual(periodPresetRange("THIS_YEAR", "2026-12-15"), {
    from: "2026-01-01",
    to: "2026-12-15",
  });
  assert.deepEqual(periodPresetRange("LAST_12_MONTHS", "2026-12-15"), {
    from: "2026-01-01",
    to: "2026-12-15",
  });
  assert.deepEqual(periodPresetRange("LAST_12_MONTHS", "2026-03-04"), {
    from: "2025-04-01",
    to: "2026-03-04",
  });
});

test("active preset matches the applied range", () => {
  assert.equal(
    activePeriodPreset("2026-03-01", "2026-03-04", "2026-03-04"),
    "THIS_MONTH",
  );
  assert.equal(
    activePeriodPreset("2025-04-01", "2026-03-04", "2026-03-04"),
    "LAST_12_MONTHS",
  );
  assert.equal(
    activePeriodPreset("2026-01-02", "2026-03-04", "2026-03-04"),
    null,
  );
});

test("a pressed preset wins when several cover the same range", () => {
  const december = ["2026-01-01", "2026-12-23", "2026-12-23"];
  assert.equal(activePeriodPreset(...december), "THIS_YEAR");
  assert.equal(
    activePeriodPreset(...december, "LAST_12_MONTHS"),
    "LAST_12_MONTHS",
  );
  assert.equal(
    activePeriodPreset("2026-12-01", "2026-12-23", "2026-12-23", "THIS_YEAR"),
    "THIS_MONTH",
  );
});
