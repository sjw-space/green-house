import assert from "node:assert/strict";
import test from "node:test";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";

// Resolves the app's "@/" alias and extensionless imports, as the bundler does.
const src = new URL("../src/", import.meta.url);
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (!specifier.startsWith("@/")) return nextResolve(specifier, context);
    const file = `${new URL(specifier.slice(2), src).href}.ts`;
    return nextResolve(existsSync(new URL(file)) ? file : specifier, context);
  },
});
const { workOperationDetailFields } =
  await import("../src/features/work-record/lib/workOperationDetailFields.ts");
const { calendarCells, calendarDay } =
  await import("../src/features/work-record/lib/workCalendar.ts");
hooks.deregister();

const shown = (details) =>
  Object.fromEntries(
    workOperationDetailFields(details).map(({ label, value }) => [
      label,
      value,
    ]),
  );

test("codes, dates and counts read as Korean text", () => {
  assert.deepEqual(
    shown({
      varietyName: "러브리스마일",
      inboundType: "FLASK_SEEDLING",
      status: "POTTING_PENDING",
      estimatedQuantity: 1200,
      pottingDueDate: [2026, 6, 9],
      placementType: "TRAY_15",
      createdOrchidGroupIds: [11, 12, 13],
      totalDiscardQuantity: 20,
    }),
    {
      품종: "러브리스마일",
      "입고 유형": "유리병 모종",
      "입고 상태": "포트작업대기",
      "예상 수량": "1,200분",
      "포트 예정일": "2026-06-09",
      "배치 규격": "15구 트레이",
      "생성된 난 묶음": "3개",
      "폐기 수량": "20분",
    },
  );
});

test("internal ids, codes and unknown values stay hidden", () => {
  assert.deepEqual(
    shown({
      varietyId: 103,
      inboundRecordId: 1,
      toBedZoneId: 10,
      startPosition: 0,
      legacyStatus: "ACTIVE",
      migrationSource: "LEGACY_WORK_RECORD",
      allocationMethod: "LEGACY_RECORDED_SOURCE_ALLOCATION",
      status: "SOMETHING_NEW",
      reason: "LEGACY_REASON",
      materialName: null,
      quantity: "",
      tempLocation: { a: 1 },
    }),
    {},
  );
  assert.deepEqual(workOperationDetailFields(null), []);
});

test("text a person entered stays as entered and labels can be replaced", () => {
  assert.deepEqual(
    workOperationDetailFields(
      { materialName: "EM", quantity: "2통" },
      (key, label) => (key === "materialName" ? "약제명" : label),
    ),
    [
      { key: "materialName", label: "약제명", value: "EM" },
      { key: "quantity", label: "사용량", value: "2통" },
    ],
  );
});

test("the phone calendar opens on the asked day, today, or the first day with work", () => {
  const work = [{ plannedStartDate: "2026-11-12", plannedEndDate: null }];
  assert.equal(calendarCells("2026-12").length, 35);
  assert.equal(
    calendarDay("2026-12-05", "2026-12", "2026-12-23", []),
    "2026-12-05",
  );
  assert.equal(
    calendarDay("2026-11-05", "2026-12", "2026-12-23", []),
    "2026-12-23",
  );
  assert.equal(calendarDay(null, "2026-11", "2026-12-23", work), "2026-11-12");
  assert.equal(calendarDay("bad", "2026-10", "2026-12-23", []), "2026-10-01");
});
