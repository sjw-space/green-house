import assert from "node:assert/strict";
import test from "node:test";
import {
  slipVarietyKind,
  slipVarietyTexts,
  varietyLabel,
} from "../src/entities/farm/slipVariety.ts";
import {
  findTakenName,
  namingNote,
} from "../src/features/inventory/lib/varietyNaming.ts";

const unnamed = { id: 1, genus: "가상속", name: "무명-2" };
const varieties = [
  unnamed,
  { id: 2, genus: "가상속", name: "분홍나래" },
  { id: 3, genus: "다른속", name: "하늘별" },
];

test("a new name is checked against the varieties of the same genus", () => {
  const taken = (genus, name) =>
    findTakenName(unnamed, { genus, name }, varieties)?.id ?? null;
  assert.equal(taken("가상속", " 분홍 나래 "), 2);
  assert.equal(taken("가상속", "하늘별"), null);
  assert.equal(taken("다른속", "하늘별"), 3);
  assert.equal(taken("가상속", "무명-2"), null);
  assert.equal(taken("가상속", ""), null);
});

test("an unchanged name is left alone even when a similar one exists", () => {
  const spaced = { id: 4, genus: "가상속", name: "분홍 나래" };
  assert.equal(findTakenName(spaced, spaced, [...varieties, spaced]), null);
});

test("the note says what naming changes", () => {
  assert.equal(
    namingNote("무명-2는", 2),
    "저장하면 무명-2는 별칭으로 남습니다. 난 묶음 2개는 새 이름으로 바뀌고, 지난 전표에 적힌 이름은 그대로입니다.",
  );
  assert.equal(
    namingNote("무명-3은", 0),
    "저장하면 무명-3은 별칭으로 남습니다. 지난 전표에 적힌 이름은 그대로입니다.",
  );
});

test("lines that name no single variety are recognised by name and genus", () => {
  assert.equal(slipVarietyKind("가상속", "가상속"), "SLIP_GENUS");
  assert.equal(slipVarietyKind("혼합", "가상속"), "SLIP_MIXED");
  assert.equal(slipVarietyKind("무명", "가상속"), "SLIP_NAMELESS");
  assert.equal(slipVarietyKind("무명-2", "가상속"), null);
  assert.equal(slipVarietyKind("", ""), null);
  assert.equal(slipVarietyTexts("가상속", "가상속").hint, undefined);
  assert.equal(varietyLabel("가상속", "가상속"), "가상속");
  assert.equal(varietyLabel("혼합", "가상속"), "혼합 / 가상속");
});
