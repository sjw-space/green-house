import assert from "node:assert/strict";
import test from "node:test";
import { salesCorrectionLines } from "../src/features/sales/lib/salesPhotoCorrections.ts";

test("shows the written value next to the value the server filled in", () => {
  const lines = salesCorrectionLines({
    items: [{ quantity: 1200, spec: "3대" }],
    corrections: [
      {
        itemIndex: 0,
        field: "QUANTITY",
        rawValue: null,
        rule: "CALCULATED",
        basis: "100 × 12",
      },
      {
        itemIndex: 0,
        field: "GRADE",
        rawValue: "〃",
        rule: "DITTO",
        basis: "1행 값",
      },
    ],
  });
  assert.deepEqual(lines, [
    {
      title: "1번째 품목 수량",
      raw: "빈칸",
      value: "1,200",
      basis: "100 × 12",
    },
    { title: "1번째 품목 등급", raw: "〃", value: "3대", basis: "1행 값" },
  ]);
});

test("ignores a correction that does not point at a row", () => {
  assert.deepEqual(
    salesCorrectionLines({
      items: [],
      corrections: [{ itemIndex: 2, field: "QUANTITY" }],
    }),
    [],
  );
  assert.deepEqual(salesCorrectionLines({}), []);
});
