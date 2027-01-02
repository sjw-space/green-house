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
const {
  badgeLabel,
  countTargetStates,
  describeNotification,
  describeTargets,
  formatOccurredAt,
  notificationLayout,
  notificationListHref,
  notificationTypeName,
  sortTargets,
  targetFigures,
} = await import("../src/features/notifications/lib/notificationView.ts");
const { auctionNotificationRenderers: renderers } =
  await import("../src/features/sales/lib/auctionNotificationRenderers.ts");
hooks.deregister();

const base = {
  id: 1,
  severity: "INFO",
  targetCount: 0,
  targetsTruncated: false,
  target: null,
  counts: {},
  attributes: {},
  occurrenceCount: 1,
  firstOccurredAt: "2026-12-20T05:00:00",
  lastOccurredAt: "2026-12-20T05:00:00",
  read: false,
};

test("auction results open the results of that house and date", () => {
  const view = describeNotification(
    {
      ...base,
      type: "AUCTION_RESULT_ARRIVED",
      counts: { results: 12 },
      attributes: {
        auctionHouseId: "3",
        auctionHouseName: "음성",
        auctionDate: "2026-12-20",
      },
    },
    renderers,
  );
  assert.equal(view.title, "경매 결과 도착");
  assert.equal(view.detail, "음성 · 12-20 경매 12건");
  assert.equal(view.tone, "info");
  assert.equal(
    view.href,
    "/sales/auction-results?auctionHouseId=3&from=2026-12-20&to=2026-12-20",
  );
});

test("results show what the scheduled auto-match did with them", () => {
  const detail = (counts) =>
    describeNotification(
      {
        ...base,
        type: "AUCTION_RESULT_ARRIVED",
        counts,
        attributes: {
          auctionHouseId: "3",
          auctionHouseName: "음성",
          auctionDate: "2026-12-20",
        },
      },
      renderers,
    ).detail;
  assert.equal(
    detail({ results: 13, matched: 11, review: 2 }),
    "음성 · 12-20 경매 13건 · 자동 연결 11건 · 검토 필요 2건",
  );
  assert.equal(
    detail({ results: 13, matched: 0, review: 1 }),
    "음성 · 12-20 경매 13건 · 검토 필요 1건",
  );
  assert.equal(
    detail({ results: 13, matched: 0, review: 0 }),
    "음성 · 12-20 경매 13건",
  );
});

test("results without a date or name still describe the house", () => {
  const view = describeNotification(
    {
      ...base,
      type: "AUCTION_RESULT_ARRIVED",
      counts: { results: 1 },
      attributes: { auctionHouseId: "3" },
    },
    renderers,
  );
  assert.equal(view.detail, "경매장 1건");
  assert.equal(view.href, "/sales/auction-results?auctionHouseId=3");
});

test("expiry opens the review filter with the server severity", () => {
  const view = describeNotification(
    {
      ...base,
      type: "AUCTION_WINDOW_EXPIRED",
      severity: "WARNING",
      counts: { lots: 4 },
      attributes: { businessDate: "2026-12-20" },
    },
    renderers,
  );
  assert.equal(view.detail, "출하 품목 4건 · 반환·정산 누락 확인");
  assert.equal(view.tone, "warning");
  assert.equal(view.href, "/sales/auction?reviewOnly=true");
});

test("a notification with one target opens that target", () => {
  const result = (ref) =>
    describeNotification(
      {
        ...base,
        type: "AUCTION_RESULT_ARRIVED",
        counts: { results: 2 },
        attributes: { auctionHouseId: "3" },
        targetCount: 1,
        target: { kind: "AUCTION_RESULT_DAY", ref },
      },
      renderers,
    ).href;
  assert.equal(
    decodeURIComponent(result("3:2026-12-20")),
    '/sales/auction-results?group=["2026-12-20",3]&panel=detail',
  );
  assert.equal(
    decodeURIComponent(result("3:none")),
    '/sales/auction-results?group=["",3]&panel=detail',
  );

  const expiry = {
    ...base,
    type: "AUCTION_WINDOW_EXPIRED",
    severity: "WARNING",
    counts: { lots: 1 },
    attributes: { businessDate: "2026-12-20" },
    targetCount: 1,
    target: { kind: "AUCTION_REVIEW_ITEM", ref: "41:9" },
  };
  assert.equal(
    describeNotification(expiry, renderers).href,
    "/sales/auction?lotId=41&panel=detail",
  );
  // Several targets open the notification detail; none recorded (old ones) the filtered list.
  assert.equal(
    describeNotification({ ...expiry, targetCount: 2, target: null }, renderers)
      .href,
    "/notifications/1",
  );
  assert.equal(
    describeNotification({ ...expiry, targetCount: 0, target: null }, renderers)
      .href,
    "/sales/auction?reviewOnly=true",
  );
  assert.equal(
    notificationListHref({ ...expiry, targetCount: 2 }, renderers),
    "/sales/auction?reviewOnly=true",
  );
});

test("the detail lists each target by the facts of its module", () => {
  const rows = describeTargets(
    "AUCTION_WINDOW_EXPIRED",
    [
      {
        kind: "AUCTION_REVIEW_ITEM",
        ref: "41:9",
        state: "OPEN",
        facts: {
          auctionHouseName: "음성",
          shipmentDate: "2026-06-01",
          itemName: "카틀레야",
          varietyName: "CA15",
          grade: "특",
          quantity: "1200",
          windowEndDate: "2026-06-20",
        },
      },
      { kind: "AUCTION_REVIEW_ITEM", ref: "42:10", state: "GONE", facts: {} },
    ],
    renderers,
  );
  const { facts, ...row } = rows[0];
  assert.equal(facts.varietyName, "CA15");
  assert.deepEqual(row, {
    key: "AUCTION_REVIEW_ITEM 41:9",
    label: "카틀레야 CA15 특",
    details: ["음성 26-06-01 출하 1,200분", "26-06-20 기간 종료"],
    state: "OPEN",
    href: "/sales/auction?lotId=41&panel=detail",
  });
  // A target that no longer exists shows by its id and opens nothing.
  assert.equal(rows[1].label, "출하 품목 #42");
  assert.deepEqual(rows[1].details, []);
  assert.equal(rows[1].href, null);

  const [failure] = describeTargets(
    "AUCTION_ROUND_FAILURE_INFERRED",
    [
      {
        kind: "AUCTION_INFERRED_FAILURE",
        ref: "41:77",
        state: "CLOSED",
        facts: {
          itemName: "석곡",
          auctionDate: "2026-06-08",
          failedQuantity: "30",
        },
      },
    ],
    renderers,
  );
  assert.equal(failure.label, "석곡");
  assert.deepEqual(failure.details, ["26-06-08 유찰 추정 30분"]);

  const [day] = describeTargets(
    "AUCTION_RESULT_ARRIVED",
    [
      {
        kind: "AUCTION_RESULT_DAY",
        ref: "3:2026-06-08",
        state: "NONE",
        facts: { auctionHouseName: "유통(양재)", auctionDate: "2026-06-08" },
      },
    ],
    renderers,
  );
  assert.equal(day.label, "유통(양재) · 26-06-08 경매");
  assert.equal(
    decodeURIComponent(day.href),
    '/sales/auction-results?group=["2026-06-08",3]&panel=detail',
  );

  // Unknown types (a newer server) still list their targets, by ref.
  const [unknown] = describeTargets(
    "SOMETHING_NEW",
    [{ kind: "NEW_KIND", ref: "7", state: "OPEN", facts: {} }],
    renderers,
  );
  assert.equal(unknown.label, "7");
  assert.equal(unknown.href, null);
});

test("target states are counted for the detail summary", () => {
  assert.deepEqual(
    countTargetStates([
      { state: "OPEN" },
      { state: "CLOSED" },
      { state: "CLOSED" },
      { state: "GONE" },
    ]),
    { OPEN: 1, CLOSED: 2, GONE: 1, NONE: 0 },
  );
});

test("what is left to handle comes first, in the recorded order", () => {
  const targets = [
    { id: 1, state: "GONE" },
    { id: 2, state: "CLOSED" },
    { id: 3, state: "OPEN" },
    { id: 4, state: "NONE" },
    { id: 5, state: "OPEN" },
  ];
  assert.deepEqual(
    sortTargets(targets).map(({ id }) => id),
    [3, 5, 4, 2, 1],
  );
});

test("target figures leave out states that do not apply", () => {
  const labels = (...states) =>
    targetFigures(
      "출하 품목",
      states.map((state) => ({ state })),
    ).map(({ label, value }) => `${label} ${value}`);
  assert.deepEqual(labels("OPEN", "CLOSED", "CLOSED"), [
    "출하 품목 3",
    "남음 1",
    "처리됨 2",
  ]);
  assert.deepEqual(labels("OPEN", "GONE"), [
    "출하 품목 2",
    "남음 1",
    "처리됨 0",
    "없어짐 1",
  ]);
  assert.deepEqual(labels("NONE"), ["출하 품목 1"]);
});

test("auction results show their counts, older ones without the match counts", () => {
  const layout = (counts) =>
    notificationLayout(
      {
        ...base,
        type: "AUCTION_RESULT_ARRIVED",
        counts,
        attributes: { auctionHouseName: "음성", auctionDate: "2026-12-20" },
      },
      renderers,
    );
  const { summary, openLabel } = layout({ results: 12, matched: 9, review: 3 });
  assert.equal(openLabel, "경매 결과 보기");
  assert.deepEqual(
    summary.figures.map(({ label, value, leftToDo }) => [
      label,
      value,
      !!leftToDo,
    ]),
    [
      ["결과", 12, false],
      ["자동 연결", 9, false],
      ["검토 필요", 3, true],
    ],
  );
  assert.deepEqual(summary.fields, [
    { label: "경매장", value: "음성" },
    { label: "경매일", value: "26-12-20" },
  ]);
  assert.deepEqual(
    layout({ results: 12 }).summary.figures.map(({ label }) => label),
    ["결과"],
  );
});

test("target columns read the facts and stay empty for missing ones", () => {
  const values = (type, facts) =>
    notificationLayout({ ...base, type }, renderers).targetColumns.map(
      ({ label, value }) => [label, value(facts)],
    );
  assert.deepEqual(
    values("AUCTION_ROUND_FAILURE_INFERRED", {
      auctionHouseName: "음성",
      shipmentDate: "2026-06-01",
      quantity: "1200",
      auctionDate: "2026-06-08",
      failedQuantity: "30",
    }),
    [
      ["경매장", "음성"],
      ["출하일", "26-06-01"],
      ["출하 수량", "1,200분"],
      ["유찰 추정", "26-06-08 · 30분"],
    ],
  );
  assert.ok(values("AUCTION_WINDOW_EXPIRED", {}).every(([, value]) => !value));
  // Types this app does not know only list their targets.
  assert.deepEqual(
    notificationLayout({ ...base, type: "SOMETHING_NEW" }, renderers),
    { summary: null, targetName: "대상", targetColumns: [], openLabel: "열기" },
  );
});

test("unknown types from a newer server show without a target", () => {
  const view = describeNotification(
    { ...base, type: "SOMETHING_NEW" },
    renderers,
  );
  assert.equal(view.title, "새 알림");
  assert.equal(view.href, null);
  // Not an own key of the renderers either.
  assert.equal(
    describeNotification({ ...base, type: "toString" }, renderers).href,
    null,
  );
});

test("occurrence times are shown in the farm time zone", () => {
  assert.equal(
    formatOccurredAt("2026-12-20T15:30:00", "Asia/Seoul"),
    "12-21 00:30",
  );
  assert.equal(formatOccurredAt("2026-12-20T15:30:00Z", "UTC"), "12-20 15:30");
  assert.equal(formatOccurredAt("not a date", "Asia/Seoul"), "");
  // The year is that of the farm time zone as well.
  assert.equal(
    formatOccurredAt("2026-12-31T15:30:00", "Asia/Seoul", { year: true }),
    "27-01-01 00:30",
  );
});

test("badge hides zero and caps large counts", () => {
  assert.equal(badgeLabel(0), null);
  assert.equal(badgeLabel(7), "7");
  assert.equal(badgeLabel(120), "99+");
});

test("settings name notification types with the panel titles", () => {
  assert.equal(
    notificationTypeName("AUCTION_RESULT_ARRIVED", renderers),
    "경매 결과 도착",
  );
  assert.equal(
    notificationTypeName("AUCTION_WINDOW_EXPIRED", renderers),
    "경매 기간 만료",
  );
  assert.equal(notificationTypeName("SOMETHING_NEW", renderers), "새 알림");
});
