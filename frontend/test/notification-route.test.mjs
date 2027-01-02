import assert from "node:assert/strict";
import test from "node:test";
import {
  readNotificationRoute,
  writeNotificationRoute,
} from "../src/features/notifications/lib/notificationRoute.ts";

const read = (query) => readNotificationRoute(new URLSearchParams(query));
const write = (query, route) => {
  const params = new URLSearchParams(query);
  writeNotificationRoute(params, route);
  return params.toString();
};

test("the list page and the picked notification come from the URL", () => {
  assert.deepEqual(read(""), { page: 0, size: 20, id: null });
  assert.deepEqual(read("page=2&size=50&id=40"), { page: 2, size: 50, id: 40 });
});

test("values the list cannot use fall back to the defaults", () => {
  assert.deepEqual(read("page=-1&size=33&id=0"), {
    page: 0,
    size: 20,
    id: null,
  });
  assert.deepEqual(read("page=1.5&size=x&id=abc"), {
    page: 0,
    size: 20,
    id: null,
  });
});

test("defaults are left out of the URL and other parameters stay", () => {
  assert.equal(write("", { page: 0, size: 20, id: null }), "");
  assert.equal(
    write("page=3&id=7&other=1", { page: 0, size: 50, id: null }),
    "other=1&size=50",
  );
  const route = { page: 2, size: 10, id: 40 };
  assert.deepEqual(read(write("", route)), route);
});
