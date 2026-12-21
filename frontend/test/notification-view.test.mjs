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
  describeNotification,
  formatOccurredAt,
  notificationTypeName,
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
  assert.equal(view.detail, "출하 품목 4건 · 반환 여부 검토 필요");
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
    '/sales/auction-results?group=["2026-12-20",3]',
  );
  assert.equal(
    decodeURIComponent(result("3:none")),
    '/sales/auction-results?group=["",3]',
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
    "/sales/auction?lotId=41",
  );
  // Several targets (or none recorded) open the filtered list.
  assert.equal(
    describeNotification({ ...expiry, targetCount: 2, target: null }, renderers)
      .href,
    "/sales/auction?reviewOnly=true",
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
