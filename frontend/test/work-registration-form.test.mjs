import assert from "node:assert/strict";
import test from "node:test";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";

// Resolves the app's "@/" alias and extensionless imports, as the bundler does.
const src = new URL("../src/", import.meta.url);
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    const url = specifier.startsWith("@/")
      ? new URL(specifier.slice(2), src)
      : specifier.startsWith(".") && context.parentURL
        ? new URL(specifier, context.parentURL)
        : null;
    const file = url && `${url.href}.ts`;
    return nextResolve(
      file && existsSync(new URL(file)) ? file : specifier,
      context,
    );
  },
});
const {
  countAutoSplitWorks,
  createInitialWorkOperationForm,
  getSaveUnavailableReason,
  getVisibleWorkDetails,
} =
  await import("../src/features/work-record/model/registration/workOperationRegistration.ts");
hooks.deregister();

const type = (template, workflow = "GENERIC") => ({
  id: 1,
  name: "작업",
  template,
  workflow,
  targetSource: workflow === "POTTING" ? "INBOUND_RECORD" : "ORCHID_GROUP",
});
const filled = {
  ...createInitialWorkOperationForm("2026-12-30", type("PESTICIDE")),
  materialName: " 살균제 ",
  dilutionRatio: "1000배",
  quantity: "200L",
};

test("only what the work type asks for is saved, whatever was typed before", () => {
  assert.deepEqual(getVisibleWorkDetails(filled, type("PESTICIDE")), {
    materialName: "살균제",
    dilutionRatio: "1000배",
    quantity: "200L",
  });
  assert.deepEqual(getVisibleWorkDetails(filled, type("CLEANUP")), {
    materialName: null,
    dilutionRatio: null,
    quantity: "200L",
  });
  // Its amounts come with the result.
  assert.deepEqual(
    getVisibleWorkDetails(filled, type("REPOT", "STRUCTURE_CHANGE")),
    { materialName: null, dilutionRatio: null, quantity: null },
  );
});

test("every work that changes the groups is split by variety", () => {
  const targets = ["설원", "설원", "산들"].map((varietyName) => ({
    varietyName,
  }));
  for (const workflow of ["STRUCTURE_CHANGE", "MOVEMENT", "DISCARD", "POTTING"])
    assert.equal(countAutoSplitWorks(targets, type("MEMO", workflow)), 2);
  assert.equal(countAutoSplitWorks(targets, type("MEMO")), 0);
});

test("the sentence beside the button says what is missing", () => {
  const reason = (workType, over = {}) =>
    getSaveUnavailableReason({
      form: filled,
      registrationMode: "RECORD",
      selectedWorkType: workType,
      targetCount: 1,
      targetsLoading: false,
      ...over,
    });
  const discard = type("DISCARD", "DISCARD");
  const untitled = { form: { ...filled, title: " " } };
  assert.equal(reason(type("MEMO")), null);
  assert.equal(
    reason(type("MEMO"), { targetCount: 0 }),
    "난 묶음을 고르면 저장할 수 있습니다.",
  );
  assert.equal(
    reason(discard, { targetCount: 0 }),
    "난 묶음을 고르면 결과를 입력할 수 있습니다.",
  );
  assert.equal(
    reason(type("MEMO"), untitled),
    "작업명을 입력하면 저장할 수 있습니다.",
  );
  assert.equal(reason(discard, untitled), null);
  assert.equal(
    reason(type("MEMO"), { targetsLoading: true }),
    "대상을 불러오는 중입니다.",
  );
});
