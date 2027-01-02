import assert from "node:assert/strict";
import test from "node:test";
import { registerHooks } from "node:module";
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    return nextResolve(
      specifier.startsWith("./") && !specifier.endsWith(".ts")
        ? `${specifier}.ts`
        : specifier,
      context,
    );
  },
});
const { clearEditedSalesReviews, confirmSalesReview, withRecognizedSalesSlip } =
  await import("../src/features/sales/lib/salesPhotoForm.ts");
const {
  hasOwnSalesInput,
  mergeRereadSalesSlip,
  resolveRereadForm,
  resolveRereadItem,
  waitingRereadFields,
} = await import("../src/features/sales/lib/salesPhotoReread.ts");
const {
  confirmSharedQuantity,
  releaseSharedQuantity,
  salesReviewCount,
  salesReviewEntries,
  salesReviewGroups,
  salesReviewItems,
  salesReviewLine,
  sharedQuantityIssue,
} = await import("../src/features/sales/lib/salesPhotoReviews.ts");
const { createInitialSalesForm, withSalesRecordingMode } =
  await import("../src/features/sales/lib/salesForm.ts");
const { rereadingPhotoIds, salesReadingHistory, salesReadingStatus } =
  await import("../src/features/sales/lib/salesReadingProgress.ts");
hooks.deregister();

const empty = () =>
  withSalesRecordingMode(createInitialSalesForm("2026-12-01"), true);
const row = (itemName, quantity, unitPrice, extra = {}) => ({
  itemName,
  varietyId: itemName.length,
  quantity,
  unitPrice,
  ...extra,
});
const result = (items, extra = {}) => ({
  salesType: "DIRECT",
  saleDate: "2026-11-20",
  partnerId: 3,
  items,
  ...extra,
});
const read = (form, value) =>
  withRecognizedSalesSlip(
    form,
    value,
    value.partnerId == null ? "" : String(value.partnerId),
  );
const setItem = (form, index, values) => ({
  ...form,
  items: form.items.map((item, i) =>
    i === index ? { ...item, ...values } : item,
  ),
});

test("a reading never replaces what the person changed and offers the difference", () => {
  const base = read(
    empty(),
    result([row("가람", 7, 1000), row("나래말", 8, 2000)]),
  );
  assert.equal(hasOwnSalesInput(base, base), false);
  const current = setItem({ ...base, saleDate: "2026-11-21" }, 0, {
    quantity: "9",
    memo: "직접 메모",
  });
  assert.equal(hasOwnSalesInput(current, base), true);
  const next = read(
    current,
    result([row("가람", 5, 1500), row("다솜한별", 8, 2000)], {
      saleDate: "2026-11-22",
      reviewFields: [
        { field: "QUANTITY", itemIndex: 0, reason: "흐림", cause: "UNCLEAR" },
      ],
    }),
  );
  let merged = mergeRereadSalesSlip(base, current, next);
  assert.equal(merged.saleDate, "2026-11-21");
  assert.equal(merged.items[0].quantity, "9");
  assert.equal(merged.items[0].memo, "직접 메모");
  // Untouched values follow the new reading.
  assert.equal(merged.items[0].unitPrice, "1500");
  assert.equal(merged.items[1].itemName, "다솜한별");
  assert.equal(merged.items[0].fieldReviews.QUANTITY, undefined);
  assert.deepEqual(waitingRereadFields(merged.items[0]), ["quantity", "memo"]);
  assert.equal(salesReviewCount(merged), 3);

  merged = resolveRereadItem(merged, 0, "quantity", true);
  assert.equal(merged.items[0].quantity, "5");
  merged = resolveRereadItem(merged, 0, "memo", false);
  assert.equal(merged.items[0].memo, "직접 메모");
  assert.equal(merged.items[0].reread, undefined);
  merged = resolveRereadForm(merged, "saleDate", true);
  assert.equal(merged.saleDate, "2026-11-22");
  assert.equal(merged.reread, undefined);
});

test("changed rows are kept as a whole when a new reading has other rows", () => {
  const base = read(empty(), result([row("가람", 7, 1000)]));
  const current = {
    ...base,
    items: [...base.items, { ...base.items[0], itemName: "직접 추가" }],
  };
  const next = read(
    current,
    result([row("가람", 7, 1000), row("나래", 3, 500), row("다솜", 1, 5)]),
  );
  const merged = mergeRereadSalesSlip(base, current, next);
  assert.deepEqual(
    merged.items.map((item) => item.itemName),
    ["가람", "직접 추가"],
  );
  assert.equal(resolveRereadForm(merged, "items", true).items.length, 3);
  // Without own changes the new rows are simply taken.
  assert.equal(mergeRereadSalesSlip(base, base, next).items.length, 3);
});

test("a sales type and partner chosen by the person survive a reading of the other type", () => {
  const base = read(empty(), result([row("가람", 7, 1000)]));
  const current = { ...base, salesType: "AUCTION", partnerId: "9" };
  const merged = mergeRereadSalesSlip(base, current, base);
  assert.equal(merged.salesType, "AUCTION");
  assert.equal(merged.partnerId, "9");
  assert.equal(merged.salesStatus, "출하 완료");
  assert.equal(
    resolveRereadForm(merged, "salesType", true).salesType,
    "DIRECT",
  );
});

const shared = () =>
  read(
    empty(),
    result(
      [row("가람", 7, 6000), row("나래말", 8, 6000), row("다솜한별", 1, 100)],
      {
        sharedQuantities: [{ itemIndexes: [0, 1], quantity: 15 }],
        reviewFields: [0, 1].flatMap((itemIndex) =>
          ["QUANTITY", "AMOUNT"].map((field) => ({
            field,
            itemIndex,
            reason: "함께 적힌 수량",
            cause: "SHARED",
          })),
        ),
      },
    ),
  );

test("a shared total is one thing to check and can only be accepted when it adds up", () => {
  let form = shared();
  assert.equal(salesReviewCount(form), 1);
  assert.equal(sharedQuantityIssue(form), null);
  const edited = clearEditedSalesReviews(
    form,
    setItem(form, 0, { quantity: "6" }),
  );
  assert.equal(edited.items[0].fieldReviews.QUANTITY.cause, "SHARED");
  assert.match(sharedQuantityIssue(edited), /15개.*14개/);
  assert.equal(confirmSharedQuantity(edited, 0), edited);
  form = confirmSharedQuantity(form, 0);
  assert.equal(salesReviewCount(form), 0);
  const released = releaseSharedQuantity(edited, 0);
  assert.equal(sharedQuantityIssue(released), null);
  assert.equal(salesReviewCount(released), 0);
  assert.equal(released.items[0].quantity, "6");
});

test("fields of one calculation are counted, corrected and confirmed together", () => {
  const form = read(
    empty(),
    result([row("가람", 7, 6000)], {
      reviewFields: ["QUANTITY", "UNIT_PRICE", "AMOUNT"]
        .map((field) => ({
          field,
          itemIndex: 0,
          reason: "불일치",
          cause: "MISMATCH",
        }))
        .concat([
          {
            field: "GRADE",
            itemIndex: 0,
            reason: "고쳐 씀",
            cause: "OVERWRITTEN",
          },
          { field: "SALE_DATE", itemIndex: null, reason: "흐림" },
        ]),
    }),
  );
  assert.equal(salesReviewCount(form), 3);
  assert.deepEqual(salesReviewGroups(form.items[0].fieldReviews)[0].fields, [
    "QUANTITY",
    "UNIT_PRICE",
    "AMOUNT",
  ]);
  const corrected = clearEditedSalesReviews(
    form,
    setItem(form, 0, { unitPrice: "7000" }),
  );
  assert.deepEqual(Object.keys(corrected.items[0].fieldReviews), ["GRADE"]);
  assert.equal(
    salesReviewCount(confirmSalesReview(corrected, "GRADE", [0])),
    1,
  );
});

test("the list says what to look at, why, and where it is", () => {
  const mark = (field, itemIndex, reason, cause = "UNCLEAR") => ({
    field,
    itemIndex,
    reason,
    cause,
  });
  const form = read(
    empty(),
    result([row("가람", 7, 6000), row("가람", 1200, 100), row("", 1, 1)], {
      reviewFields: [
        mark("SALES_TYPE", null, "가격 칸이 잘림"),
        mark("ITEM_NAME", 0, "이름 흐림"),
        mark("ITEM_NAME", 1, "이름 흐림"),
        mark("QUANTITY", 1, "덧쓴 자국", "OVERWRITTEN"),
        mark("QUANTITY", 2, "불일치", "MISMATCH"),
        mark("AMOUNT", 2, "불일치", "MISMATCH"),
      ],
    }),
  );
  const entries = salesReviewEntries(form);
  assert.deepEqual(
    entries.map(({ subject, label, reason, target }) => [
      subject,
      label,
      reason,
      target,
    ]),
    [
      ["", "판매 유형 일반 판매", "가격 칸이 잘림", "SALES_TYPE"],
      // Rows of one variety share the field of its name.
      ["", "품종 가람", "이름 흐림", "ITEM_NAME:0"],
      ["가람", "수량 1,200", "고쳐 쓴 값 · 덧쓴 자국", "QUANTITY:1"],
      ["3번째 품목", "수량·금액", "계산이 맞지 않음 · 불일치", "QUANTITY:2"],
    ],
  );
  assert.deepEqual(entries[1].action.indices, [0, 1]);
  assert.equal(new Set(entries.map((entry) => entry.key)).size, 4);
  assert.equal(salesReviewCount(form), 4);
  // The slip itself has no item to open.
  assert.deepEqual(
    entries.map((entry) => salesReviewItems(form, entry)),
    [[], [0, 1], [1], [2]],
  );
  assert.equal(salesReviewLine(entries[1]), "이름 흐림");
  // A value alone would not say what it is.
  const reread = { kind: "reread", index: 0, field: "quantity" };
  assert.equal(
    salesReviewLine({
      label: "수량 다시 읽은 값",
      reason: "24",
      action: reread,
    }),
    "수량 다시 읽은 값 24",
  );
});

test("an unusual price is settled on purpose and apart from the calculation", () => {
  const form = read(
    empty(),
    result([row("가람", 7, 17000)], {
      reviewFields: [
        { field: "UNIT_PRICE", itemIndex: 0, reason: "차이", cause: "UNUSUAL" },
        {
          field: "QUANTITY",
          itemIndex: 0,
          reason: "불일치",
          cause: "MISMATCH",
        },
      ],
    }),
  );
  assert.equal(salesReviewCount(form), 2);
  const corrected = clearEditedSalesReviews(
    form,
    setItem(form, 0, { unitPrice: "12000" }),
  );
  assert.deepEqual(Object.keys(corrected.items[0].fieldReviews), ["QUANTITY"]);
  const counted = clearEditedSalesReviews(
    form,
    setItem(form, 0, { quantity: "8" }),
  );
  assert.deepEqual(Object.keys(counted.items[0].fieldReviews), ["UNIT_PRICE"]);
});

test("progress only names steps that were reported", () => {
  const step = (sequence, kind, photoIds, extra = {}) => ({
    sequence,
    kind,
    photoIds,
    at: `2026-12-27T00:00:0${sequence}Z`,
    ...extra,
  });
  const progress = {
    stage: "READING",
    photoIds: ["a", "b"],
    steps: [
      step(1, "READING_STARTED", ["a", "b"]),
      step(2, "LOOKUP_DONE", [], {
        lookup: { tool: "search_varieties", query: "가람", results: 2 },
      }),
      step(3, "FIRST_READ_DONE", ["a", "b"]),
      step(4, "REREAD_STARTED", ["b"]),
    ],
  };
  assert.deepEqual(rereadingPhotoIds(progress), ["b"]);
  assert.match(
    salesReadingStatus(progress, false).description,
    /2개 중 흐린 1개/,
  );
  const checking = { ...progress, stage: "VALIDATING" };
  assert.deepEqual(rereadingPhotoIds(checking), []);
  const lines = salesReadingHistory(
    [
      {
        steps: progress.steps,
        finishedAt: "2026-12-27T00:01:00Z",
        read: 1,
        failed: 1,
      },
    ],
    { ...progress, steps: progress.steps.slice(0, 1) },
  );
  assert.deepEqual(
    lines.map((line) => line.text),
    [
      "전표 2개 읽기 시작",
      '품종 "가람" 검색 · 후보 2개',
      "전표 2개 첫 판독 완료",
      "흐린 전표 1개 큰 사진으로 다시 읽기 시작",
      "전표 1개 입력 완료 · 1개 읽기 실패",
      "전표 2개 읽기 시작",
    ],
  );
  assert.equal(new Set(lines.map((line) => line.key)).size, lines.length);
});
