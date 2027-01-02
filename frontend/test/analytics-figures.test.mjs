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
const { salesPerformanceFigures } =
  await import("../src/features/analytics/lib/figures.ts");
const { chartGenera, chartPoints, PARTIAL_MONTH_COLOR } =
  await import("../src/features/analytics/lib/salesPerformanceView.ts");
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
