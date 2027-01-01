import assert from "node:assert/strict";
import test from "node:test";
import {
  describePlacement,
  referenceLabel,
} from "../src/entities/farm/model/placement.ts";

const group = (id, varietyName, quantity, startPosition, endPosition) => ({
  id,
  varietyName,
  quantity,
  startPosition,
  endPosition,
});
const reference = (kind, startCell, endCell, rest = {}) => ({
  kind,
  bedZoneId: 1,
  startCell,
  endCell,
  varietyName: "설원",
  quantity: 80,
  ...rest,
});
const describe = (startCell, endCell, references = [], rest = {}) =>
  describePlacement({
    freeOrchidGroupIds: new Set(),
    orchidGroups: [],
    range: { startCell, endCell },
    references,
    ...rest,
  });

test("empty cells need no explanation", () => {
  assert.equal(describe(1, 4), null);
  assert.equal(describe(1, 4, [reference("RESULT", 5, 8)]), null);
});

test("an orchid group outside the work cannot be moved from here", () => {
  const notice = describe(3, 6, [], {
    orchidGroups: [group(7, "흰구름", 95, 0, 4)],
  });
  assert.equal(notice.blocked, true);
  assert.equal(notice.place, "1–4칸은 흰구름 95분이 이미 있는 자리입니다.");
});

test("a source emptied by the work can be used, though its group is still there", () => {
  const source = {
    freeOrchidGroupIds: new Set([7]),
    orchidGroups: [group(7, "설원", 200, 4, 13)],
  };
  const notice = describe(
    5,
    8,
    [reference("SOURCE", 5, 13, { quantity: 200 })],
    source,
  );
  assert.equal(notice.blocked, false);
  assert.equal(notice.place, "5–13칸은 이 작업의 원본 자리입니다.");
});

test("a result placed on the source blocks it and names the result to change", () => {
  const notice = describe(5, 8, [
    reference("SOURCE", 5, 13),
    reference("RESULT", 8, 10, { resultName: "이동 대상 2" }),
  ]);
  assert.deepEqual(notice, {
    blocked: true,
    place: "8–10칸은 이동 대상 2(설원 80분) 자리입니다.",
    action: "이동 대상 2의 배치 칸을 바꾸면 놓을 수 있습니다.",
  });
});

test("the part of a source that stays blocks", () => {
  const notice = describe(8, 11, [
    reference("SOURCE_REMAINING", 5, 9, { quantity: 120 }),
    reference("SOURCE", 10, 13),
  ]);
  assert.equal(notice.blocked, true);
  assert.match(notice.place, /^5–9칸은 .*원본\(설원 120분\)이 남는 자리/);
});

test("with several overlaps, the one that cannot be changed here comes first", () => {
  const notice = describe(1, 12, [
    reference("RESULT", 1, 4, { resultName: "결과 2" }),
    reference("SAVED_RESULT", 8, 9, { quantity: 60 }),
  ]);
  assert.equal(
    notice.place,
    "8–9칸은 먼저 저장한 결과(설원 60분) 자리입니다. 다른 1곳과도 겹칩니다.",
  );
  assert.equal(notice.action, "이미 저장되어 이 창에서는 바꿀 수 없습니다.");
});

test("blocks of another variety carry its name", () => {
  const other = { varietyName: "산들", quantity: 1190 };
  assert.deepEqual(
    referenceLabel(
      reference("OTHER_VARIETY_SOURCE", 1, 7, { ...other, resultName: "결과" }),
    ),
    { title: "산들 원본", detail: "1,190분" },
  );
  assert.deepEqual(
    referenceLabel(
      reference("OTHER_VARIETY_RESULT", 1, 7, {
        ...other,
        resultName: "결과 1",
      }),
    ),
    { title: "산들 결과 1", detail: "1,190분" },
  );
});
