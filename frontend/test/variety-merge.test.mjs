import assert from "node:assert/strict";
import test from "node:test";
import {
  mergeEffects,
  mergeRecordLine,
  readMergeSides,
} from "../src/features/inventory/lib/varietyMerge.ts";
import { withParticle } from "../src/shared/lib/koreanParticle.ts";

const kept = {
  id: 11,
  code: "V-011",
  genus: "가상속",
  name: "저녁놀",
  defaultPotSize: '4"',
  active: true,
  orchidGroupCount: 5,
  quantity: 1260,
  salesItemCount: 38,
  inboundRecordCount: 2,
  keepable: true,
};
const merged = {
  ...kept,
  id: 12,
  code: "V-012",
  name: "노을빛",
  orchidGroupCount: 3,
  quantity: 410,
  salesItemCount: 12,
  inboundRecordCount: 0,
};

test("the opened variety stays until the other one is chosen", () => {
  const preview = { varieties: [kept, merged], genusDiffers: false };
  assert.equal(readMergeSides(preview, null).kept.id, 11);
  assert.equal(readMergeSides(preview, 12).kept.id, 12);
  assert.equal(readMergeSides(preview, 12).merged.id, 11);
});

test("a variety the server refuses to keep is never the kept one", () => {
  const preview = {
    varieties: [{ ...kept, active: false, keepable: false }, merged],
    genusDiffers: false,
  };
  assert.equal(readMergeSides(preview, null).kept.id, 12);
  assert.equal(readMergeSides(preview, 11).kept.id, 12);
});

test("effects add both sides and leave unchanged values unmarked", () => {
  assert.deepEqual(mergeEffects(kept, merged), [
    { label: "난 묶음", before: "5개", after: "8개" },
    { label: "보유 수량", before: "1,260분", after: "1,670분" },
    { label: "전표 품목", before: "38건", after: "50건" },
    { label: "입고 기록", after: "2건" },
    { label: "별칭", after: "노을빛 추가" },
    { label: "경매 매칭 규칙", after: "노을빛 → 저녁놀" },
    { label: "지난 전표에 적힌 이름", after: "노을빛 그대로" },
  ]);
  assert.equal(mergeEffects(kept, { ...merged, name: "저녁놀" }).length, 4);
});

test("a merge record says what moved, and the kept name only after a rename", () => {
  const record = {
    id: 1,
    keptName: "저녁놀",
    mergedCode: "V-012",
    mergedGenus: "가상속",
    mergedName: "노을빛",
    orchidGroupCount: 3,
    salesItemCount: 12,
    inboundRecordCount: 0,
    reason: "예전 이름",
    mergedBy: null,
    mergedAt: "2026-12-30T01:00:00Z",
  };
  assert.equal(
    mergeRecordLine(record, "저녁놀"),
    "노을빛(가상속, V-012) 합침 · 난 묶음 3개, 전표 품목 12건 · 예전 이름",
  );
  assert.equal(
    mergeRecordLine(
      { ...record, orchidGroupCount: 0, salesItemCount: 0, reason: null },
      "새 저녁놀",
    ),
    "노을빛(가상속, V-012) 합침 (당시 이름 저녁놀) · 옮긴 기록 없음",
  );
});

test("particles follow the last letter", () => {
  assert.equal(withParticle("저녁놀", "로/으로"), "저녁놀로");
  assert.equal(withParticle("노을빛", "로/으로"), "노을빛으로");
  assert.equal(withParticle("달무리", "와/과"), "달무리와");
  assert.equal(withParticle("노을빛", "은/는"), "노을빛은");
  assert.equal(withParticle("무명-1", "로/으로"), "무명-1로");
  assert.equal(withParticle("무명-2", "은/는"), "무명-2는");
  assert.equal(withParticle("무명-13", "와/과"), "무명-13과");
  assert.equal(withParticle("무명-20", "로/으로"), "무명-20으로");
  assert.equal(withParticle("A", "로/으로"), "A(으)로");
});
