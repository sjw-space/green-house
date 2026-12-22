import assert from "node:assert/strict";
import test from "node:test";
import {
  listReturn,
  withoutMobileDetail,
} from "../src/shared/lib/mobileDetailLink.ts";

const listUrl = "/sales/auction-results";
const opening = { pathname: "/sales/auction-results", listUrl, index: 4 };

function at(urls) {
  return (index) => urls[index] ?? null;
}

test("back over every entry the detail added, to the list it came from", () => {
  // List at 4, detail at 5, two result rows picked inside the detail at 6 and 7.
  const step = listReturn(opening, {
    pathname: "/sales/auction-results",
    search: "?group=g&row=2&panel=detail",
    index: 7,
    urlAt: at({ 4: listUrl }),
  });
  assert.deepEqual(step, { kind: "go", delta: -3 });
});

test("without readable history it goes straight to the list URL", () => {
  const step = listReturn(opening, {
    pathname: "/sales/auction-results",
    search: "?group=g&panel=detail",
    index: null,
    urlAt: () => null,
  });
  assert.deepEqual(step, { kind: "replace", url: listUrl });
});

test("a list entry replaced since is not gone back to", () => {
  const step = listReturn(opening, {
    pathname: "/sales/auction-results",
    search: "?group=g&panel=detail",
    index: 5,
    urlAt: at({ 4: "/sales/auction-results?page=2" }),
  });
  assert.deepEqual(step, { kind: "replace", url: listUrl });
});

test("a detail reached from another screen returns to this screen's list", () => {
  // Opened from the results list, then a link to a lot on the auction screen.
  const step = listReturn(opening, {
    pathname: "/sales/auction",
    search: "?lotId=41&panel=detail",
    index: 6,
    urlAt: at({ 4: listUrl }),
  });
  assert.deepEqual(step, { kind: "replace", url: "/sales/auction?lotId=41" });
});

test("a link or reload drops only the detail flag", () => {
  const step = listReturn(null, {
    pathname: "/sales/slips",
    search: "?slipId=3&panel=detail&page=1",
    index: 2,
    urlAt: () => null,
  });
  assert.deepEqual(step, {
    kind: "replace",
    url: "/sales/slips?slipId=3&page=1",
  });
  assert.equal(
    withoutMobileDetail("/work-records", "?panel=detail"),
    "/work-records",
  );
});
