import assert from "node:assert/strict";
import test from "node:test";
import {
  auctionResultGroupKey,
  parseAuctionResultGroupKey,
  requestedGroupPage,
  selectAuctionResultGroup,
} from "../src/features/sales/lib/auctionResultGroupKey.ts";

const first = { auctionDate: "2026-12-21", auctionHouseId: 1 };
const wanted = { auctionDate: null, auctionHouseId: 3 };

test("group keys round-trip and reject other values", () => {
  assert.equal(auctionResultGroupKey(first), '["2026-12-21",1]');
  assert.deepEqual(parseAuctionResultGroupKey('["2026-12-21",1]'), first);
  assert.deepEqual(parseAuctionResultGroupKey('["",3]'), wanted);
  for (const value of [
    null,
    "",
    "x",
    "[1]",
    '["12/21",1]',
    '["",-1]',
    '["","3"]',
  ])
    assert.equal(parseAuctionResultGroupKey(value), null, value);
});

test("a requested group off the list page opens once looked up", () => {
  const requested = auctionResultGroupKey(wanted);
  const base = { items: [first], requested, listLoaded: true };
  assert.equal(
    selectAuctionResultGroup({ ...base, direct: { settled: false } }),
    undefined,
  );
  assert.equal(
    selectAuctionResultGroup({
      ...base,
      direct: { data: wanted, settled: true },
    }),
    wanted,
  );
  // Gone meanwhile: the first listed group.
  assert.equal(
    selectAuctionResultGroup({ ...base, direct: { settled: true } }),
    first,
  );
  assert.equal(
    selectAuctionResultGroup({
      ...base,
      listLoaded: false,
      items: [],
      direct: { settled: false },
    }),
    undefined,
  );
});

test("a listed or missing request selects from the list", () => {
  const direct = { settled: false };
  assert.equal(
    selectAuctionResultGroup({
      items: [wanted, first],
      requested: auctionResultGroupKey(first),
      listLoaded: true,
      direct,
    }),
    first,
  );
  assert.equal(
    selectAuctionResultGroup({
      items: [first],
      requested: null,
      listLoaded: true,
      direct,
    }),
    first,
  );
  assert.equal(
    selectAuctionResultGroup({
      items: [first],
      requested: "junk",
      listLoaded: true,
      direct,
    }),
    first,
  );
});

test("the unfiltered list moves to the page holding a requested group", () => {
  const base = {
    listed: false,
    filtered: false,
    position: 26,
    size: 20,
    page: 0,
  };
  assert.equal(requestedGroupPage(base), 1);
  assert.equal(requestedGroupPage({ ...base, position: 19 }), null);
  // Already there (a stale position leaves the list alone instead of looping).
  assert.equal(requestedGroupPage({ ...base, page: 1 }), null);
  assert.equal(requestedGroupPage({ ...base, listed: true }), null);
  assert.equal(requestedGroupPage({ ...base, filtered: true }), null);
  assert.equal(requestedGroupPage({ ...base, position: undefined }), null);
});
