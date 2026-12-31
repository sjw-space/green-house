import assert from "node:assert/strict";
import test from "node:test";
import {
  opensOnRowPage,
  requestedListPage,
} from "../src/features/sales/lib/requestedListPage.ts";

test("the unfiltered list moves to the page holding the requested row", () => {
  const base = {
    listed: false,
    filtered: false,
    position: 26,
    size: 20,
    page: 0,
  };
  assert.equal(requestedListPage(base), 1);
  assert.equal(requestedListPage({ ...base, position: 19 }), null);
  assert.equal(requestedListPage({ ...base, position: 19, page: 3 }), 0);
  // Already there (a stale position leaves the list alone instead of looping).
  assert.equal(requestedListPage({ ...base, page: 1 }), null);
  assert.equal(requestedListPage({ ...base, listed: true }), null);
  assert.equal(requestedListPage({ ...base, filtered: true }), null);
  assert.equal(requestedListPage({ ...base, position: undefined }), null);
});

test("only a row named without a page or filters picks the first page to load", () => {
  const link = { selectedId: 42, pageInUrl: false, filtered: false };
  assert.equal(opensOnRowPage(link), true);
  assert.equal(opensOnRowPage({ ...link, selectedId: null }), false);
  assert.equal(opensOnRowPage({ ...link, pageInUrl: true }), false);
  assert.equal(opensOnRowPage({ ...link, filtered: true }), false);
});
