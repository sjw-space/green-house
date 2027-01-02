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
const { salesPerformanceFigures, varietyStatsFigures } =
  await import("../src/features/analytics/lib/figures.ts");
const { chartGenera, chartPoints, PARTIAL_MONTH_COLOR } =
  await import("../src/features/analytics/lib/salesPerformanceView.ts");
const { varietyStatsChoices } =
  await import("../src/features/analytics/lib/varietyStatsView.ts");
hooks.deregister();

const text = (figure) => `${figure.value}${figure.unit}`;

test("list figures split the unit from the number and name each sales type", () => {
  const figures = salesPerformanceFigures(
    {
      amount: 1_230_000,
      quantity: 150,
      slipCount: 12,
      averageUnitPrice: 8200,
      bySalesType: [
        { salesType: "DIRECT", amount: 430_000, slipCount: 5 },
        { salesType: "AUCTION", amount: 800_000, slipCount: 7 },
      ],
    },
    true,
  );
  assert.deepEqual(figures.map(text), [
    "1,230,000원",
    "150분",
    "12건",
    "8,200원",
  ]);
  assert.deepEqual(figures[0].notes, ["일반 43만 · 경매 80만"]);
  assert.deepEqual(figures[2].notes, ["일반 5 · 경매 7"]);
  assert.deepEqual(
    figures.map((figure) => figure.badge),
    ["경매 수수료 차감 추정", undefined, undefined, undefined],
  );
});

test("list figures without sales keep zero, and an unknown price has no unit", () => {
  const figures = salesPerformanceFigures({}, false);
  assert.deepEqual(figures.map(text), ["0원", "0분", "0건", "-"]);
  assert.deepEqual(figures[0].notes, []);
});

test("statistics figures say what the auction numbers are counted from", () => {
  const figures = varietyStatsFigures({
    price: {
      averageUnitPrice: 8240,
      directAverageUnitPrice: 8610,
      auctionAverageUnitPrice: null,
      quantity: 990,
      directQuantity: 990,
      auctionQuantity: 0,
    },
    auction: {
      total: {
        lotCount: 28,
        resultLotCount: 26,
        soldOutLotCount: 24,
        firstRoundSoldOutLotCount: 19,
        averageDaysToSellOut: 2.4,
        failedLotCount: 6,
        failedRoundCount: 7,
        partiallySoldRoundCount: 3,
        unconfirmedFailureRoundCount: 0,
      },
    },
  });
  assert.deepEqual(figures.map(text), [
    "8,240원",
    "990분",
    "73%",
    "2.4일",
    "7번",
  ]);
  assert.deepEqual(
    figures.map((figure) => figure.notes),
    [
      ["일반 8,610"],
      ["일반 990"],
      ["출하 품목 26개 중 19개", "결과가 아직 없는 2개 제외"],
      ["출하일부터 마지막 낙찰일까지 평균", "다 팔린 24개 기준"],
      ["출하 품목 26개 중 6개에서", "일부만 팔림 3번"],
    ],
  );
});

test("statistics figures without auction results show no number", () => {
  const figures = varietyStatsFigures({ auction: { total: { lotCount: 2 } } });
  assert.deepEqual(figures.slice(2).map(text), ["-", "-", "-"]);
  for (const figure of figures.slice(2))
    assert.deepEqual(figure.notes, ["경매 결과가 없습니다"]);
});

test("the chart keeps every month and the ten largest of the rest", () => {
  const months = [
    { month: "2026-01", amount: 0 },
    { month: "2026-02", amount: 5, partialPeriod: true },
  ];
  const monthly = chartPoints(months, "MONTH", "AMOUNT", false);
  assert.deepEqual(
    monthly.map((point) => point.label),
    ["1월", "2월"],
  );
  assert.equal(monthly[1].color, PARTIAL_MONTH_COLOR);

  const rows = Array.from({ length: 12 }, (_, index) => ({
    varietyName: `품종${index}`,
    spec: "3.0",
    genus: index < 2 ? "풍란" : "호접란",
    amount: index + 1,
  }));
  const ranked = chartPoints(rows, "VARIETY_SPEC", "AMOUNT", false);
  assert.equal(ranked.length, 10);
  assert.equal(ranked[0].label, "품종11 3.0");
  // The legend names only the genera that are drawn, in the colour of their bars.
  assert.deepEqual(chartGenera(rows, "AMOUNT"), [
    { label: "호접란", color: ranked[0].color },
  ]);
});

test("a choice without sales in the period still shows as chosen", () => {
  const stats = { spec: "4.0", partnerId: "9" };
  const data = {
    specOptions: [{ spec: "3.0" }, { spec: null }],
    partnerOptions: [{ partnerId: 1, partnerName: "봄날플라워" }],
  };
  assert.deepEqual(varietyStatsChoices(stats, data), {
    specs: ["3.0", "-", "4.0"],
    partners: [
      { id: "1", name: "봄날플라워" },
      { id: "9", name: "기간에 판매 없는 거래처" },
    ],
  });
});
