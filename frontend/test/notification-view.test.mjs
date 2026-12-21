import assert from "node:assert/strict";
import test from "node:test";
import { registerHooks } from "node:module";

// notificationView.ts imports its sibling without an extension, as the app does.
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    return nextResolve(
      specifier.startsWith(".") && !/\.[a-z]+$/i.test(specifier)
        ? `${specifier}.ts`
        : specifier,
      context,
    );
  },
});
const {
  badgeLabel,
  describeNotification,
  formatOccurredAt,
  notificationTypeName,
} = await import("../src/features/notifications/lib/notificationView.ts");
hooks.deregister();

const base = {
  id: 1,
  severity: "INFO",
  subject: null,
  counts: {},
  attributes: {},
  occurrenceCount: 1,
  firstOccurredAt: "2026-12-20T05:00:00",
  lastOccurredAt: "2026-12-20T05:00:00",
  read: false,
};

test("auction results open the results of that house and date", () => {
  const view = describeNotification({
    ...base,
    type: "AUCTION_RESULT_ARRIVED",
    counts: { results: 12 },
    attributes: {
      auctionHouseId: "3",
      auctionHouseName: "음성",
      auctionDate: "2026-12-20",
    },
  });
  assert.equal(view.title, "경매 결과 도착");
  assert.equal(view.detail, "음성 · 12-20 경매 12건");
  assert.equal(view.tone, "info");
  assert.deepEqual(view.target, {
    kind: "sales",
    tab: "auction-results",
    params: { auctionHouseId: "3", from: "2026-12-20", to: "2026-12-20" },
  });
});

test("results without a date or name still describe the house", () => {
  const view = describeNotification({
    ...base,
    type: "AUCTION_RESULT_ARRIVED",
    counts: { results: 1 },
    attributes: { auctionHouseId: "3" },
  });
  assert.equal(view.detail, "경매장 1건");
  assert.deepEqual(view.target.params, { auctionHouseId: "3" });
});

test("expiry opens the review filter with the server severity", () => {
  const view = describeNotification({
    ...base,
    type: "AUCTION_WINDOW_EXPIRED",
    severity: "WARNING",
    counts: { lots: 4 },
  });
  assert.equal(view.tone, "warning");
  assert.deepEqual(view.target, {
    kind: "sales",
    tab: "auction",
    params: { reviewOnly: "true" },
  });
});

test("unknown types from a newer server show without a target", () => {
  const view = describeNotification({ ...base, type: "SOMETHING_NEW" });
  assert.equal(view.title, "새 알림");
  assert.equal(view.target, null);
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
    notificationTypeName("AUCTION_RESULT_ARRIVED"),
    "경매 결과 도착",
  );
  assert.equal(
    notificationTypeName("AUCTION_WINDOW_EXPIRED"),
    "경매 기간 만료",
  );
  assert.equal(notificationTypeName("SOMETHING_NEW"), "새 알림");
});
