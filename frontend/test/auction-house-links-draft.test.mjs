import assert from "node:assert/strict";
import test from "node:test";
import {
  changedHouseLinks,
  houseLinksChanged,
  toHouseLinksDraft,
  toHouseLinksUpdate,
} from "../src/features/settings/lib/auctionHouseLinksDraft.ts";

test("saved settings become an editable draft and back without changes", () => {
  const saved = toHouseLinksDraft({
    auctionHouseId: 4,
    senderNumbers: ["0430000000"],
    atMarket: "EUMSEONG",
  });
  assert.deepEqual(saved, {
    senderNumbers: ["0430000000"],
    atMarket: "EUMSEONG",
  });
  assert.deepEqual(toHouseLinksUpdate(saved), {
    senderNumbers: ["0430000000"],
    atMarket: "EUMSEONG",
  });
  assert.deepEqual(toHouseLinksDraft({ auctionHouseId: 5 }), {
    senderNumbers: [],
    atMarket: "",
  });
});

test("blank number rows and surrounding spaces are not changes", () => {
  const saved = { senderNumbers: ["0430000000"], atMarket: "" };
  assert.equal(
    houseLinksChanged(saved, {
      senderNumbers: [" 0430000000 ", ""],
      atMarket: "",
    }),
    false,
  );
  assert.equal(
    houseLinksChanged(saved, {
      senderNumbers: ["0430000000", "0310000000"],
      atMarket: "",
    }),
    true,
  );
  assert.equal(
    houseLinksChanged(saved, {
      senderNumbers: ["0430000000"],
      atMarket: "GOYANG",
    }),
    true,
  );
  assert.deepEqual(
    toHouseLinksUpdate({ senderNumbers: ["", " 02-000 "], atMarket: "" }),
    {
      senderNumbers: ["02-000"],
      atMarket: undefined,
    },
  );
});

test("only houses whose links would change are saved", () => {
  const same = { senderNumbers: ["0430000000"], atMarket: "EUMSEONG" };
  const edits = {
    4: {
      auctionHouseId: 4,
      saved: same,
      draft: { ...same, senderNumbers: ["0430000000", ""] },
    },
    5: { auctionHouseId: 5, saved: same, draft: { ...same, atMarket: "" } },
  };
  assert.deepEqual(
    changedHouseLinks(edits).map((edit) => edit.auctionHouseId),
    [5],
  );
});
