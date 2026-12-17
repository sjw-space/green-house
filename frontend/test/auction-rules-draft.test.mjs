import assert from "node:assert/strict";
import test from "node:test";
import {
  AuctionRulesDraftError,
  countDraftChanges,
  emptyHouseDraft,
  resolveAuctionRuleScope,
  toAuctionRulesDraft,
  toAuctionRulesUpdate,
} from "../src/features/settings/lib/auctionRulesDraft.ts";

const rules = {
  version: 4,
  varietyAliases: [
    { source: "기타", target: "혼합", genus: null },
    { source: "퍼플", target: "미니퍼플", genus: "카틀레야" },
  ],
  genusAliases: { 온시디움1: "온시디움" },
  memoAliases: [
    {
      auctionHouseId: 4,
      genus: "온시디움",
      source: "레이디",
      varieties: ["트리포라레이디"],
    },
  ],
  houseRules: [
    {
      auctionHouseId: 4,
      form: "EUMSEONG",
      inheritMemo: true,
      readMemoVariety: true,
      groupByNumberPrefix: true,
      gradeOrder: ["GRADE", "MEMO"],
      relativeGrades: ["특", "특상"],
    },
    {
      auctionHouseId: 3,
      form: "YANGJAE",
      inheritMemo: false,
      readMemoVariety: false,
      groupByNumberPrefix: false,
      gradeOrder: ["VARIETY_SUFFIX", "GRADE", "MEMO"],
      relativeGrades: [],
    },
  ],
  printedNamesAllowMemo: ["미니퍼플"],
  maxRounds: 6,
  auctionHouses: [
    { partnerId: 4, name: "음성", autoMatching: true },
    { partnerId: 3, name: "유통(양재)", autoMatching: true },
    { partnerId: 1, name: "고양", autoMatching: false },
  ],
};

test("round-trips saved rules without changes", () => {
  const draft = toAuctionRulesDraft(rules);
  assert.equal(countDraftChanges(rules, draft), 0);
  assert.deepEqual(draft.houses["4"].gradeSlots, ["GRADE", "MEMO", ""]);
  assert.deepEqual(draft.houses["4"].relativeGrades, ["특", "특상"]);
  assert.equal(draft.houses["1"].form, "");
  const update = toAuctionRulesUpdate(rules, draft);
  assert.equal(update.version, 4);
  assert.deepEqual(
    update.houseRules.map((rule) => [rule.auctionHouseId, rule.form]),
    [
      [3, "YANGJAE"],
      [4, "EUMSEONG"],
    ],
  );
  assert.equal(update.houseRules[1].groupByNumberPrefix, true);
  assert.deepEqual(update.varietyAliases, [
    { source: "기타", target: "혼합", genus: undefined },
    { source: "퍼플", target: "미니퍼플", genus: "카틀레야" },
  ]);
  assert.deepEqual(update.genusAliases, { 온시디움1: "온시디움" });
  assert.deepEqual(
    update.memoAliases.map((alias) => [alias.auctionHouseId, alias.source]),
    [[4, "레이디"]],
  );
});

test("a chosen form opens matching for an unsupported house", () => {
  const draft = toAuctionRulesDraft(rules);
  draft.houses["1"] = emptyHouseDraft("EUMSEONG");
  const update = toAuctionRulesUpdate(rules, draft);
  assert.deepEqual(
    update.houseRules.find((rule) => rule.auctionHouseId === 1),
    {
      auctionHouseId: 1,
      form: "EUMSEONG",
      inheritMemo: false,
      readMemoVariety: false,
      groupByNumberPrefix: false,
      gradeOrder: ["GRADE", "MEMO"],
      relativeGrades: [],
    },
  );

  draft.houses["4"].form = "";
  const unsupported = toAuctionRulesUpdate(rules, draft);
  assert.equal(
    unsupported.houseRules.some((rule) => rule.auctionHouseId === 4),
    false,
  );
  assert.deepEqual(unsupported.memoAliases, []);
});

test("drops blank rows and rejects half-filled or repeated rows", () => {
  const draft = toAuctionRulesDraft(rules);
  draft.varietyAliases.push({ source: " ", target: "", genus: "" });
  draft.houses["4"].memoAliases.push({ genus: "", source: "", varieties: "" });
  assert.equal(toAuctionRulesUpdate(rules, draft).varietyAliases.length, 2);

  draft.varietyAliases.push({ source: "퍼플", target: "퍼플", genus: "" });
  assert.equal(toAuctionRulesUpdate(rules, draft).varietyAliases.length, 3);
  draft.varietyAliases.push({ source: "퍼플", target: "x", genus: "카틀레야" });
  assert.throws(() => toAuctionRulesUpdate(rules, draft), /두 번/);

  draft.varietyAliases.pop();
  draft.varietyAliases.push({ source: "지고", target: "", genus: "" });
  assert.throws(
    () => toAuctionRulesUpdate(rules, draft),
    AuctionRulesDraftError,
  );
});

test("rejects empty or repeated grade order", () => {
  const draft = toAuctionRulesDraft(rules);
  draft.houses["4"].gradeSlots = ["", "", ""];
  assert.throws(
    () => toAuctionRulesUpdate(rules, draft, { 4: "음성" }),
    /음성의 규격 열/,
  );
  draft.houses["4"].gradeSlots = ["GRADE", "", "GRADE"];
  assert.throws(() => toAuctionRulesUpdate(rules, draft), /같은 열/);
});

test("counts changed rule groups", () => {
  const draft = toAuctionRulesDraft(rules);
  draft.maxRounds = 7;
  draft.houses["4"].groupByNumberPrefix = false;
  draft.houses["4"].memoAliases[0].varieties = "핑크레이디";
  draft.houses["1"].form = "YANGJAE";
  assert.equal(countDraftChanges(rules, draft), 4);
});

test("resolves the scope from the URL against listed houses", () => {
  assert.deepEqual(resolveAuctionRuleScope(null, rules.auctionHouses), {
    kind: "common",
  });
  assert.equal(
    resolveAuctionRuleScope("4", rules.auctionHouses).house.name,
    "음성",
  );
  assert.deepEqual(resolveAuctionRuleScope("99", rules.auctionHouses), {
    kind: "common",
  });
});
