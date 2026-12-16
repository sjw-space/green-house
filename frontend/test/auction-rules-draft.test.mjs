import assert from "node:assert/strict";
import test from "node:test";
import {
  AuctionRulesDraftError,
  countDraftChanges,
  resolveAuctionRuleScope,
  toAuctionRulesDraft,
  toAuctionRulesUpdate,
} from "../src/features/settings/lib/auctionRulesDraft.ts";

const rules = {
  version: 4,
  varietyAliases: { 기타: "혼합" },
  genusAliases: {},
  memoAliases: [
    {
      market: "음성",
      genus: "온시디움",
      source: "레이디",
      varieties: ["트리포라레이디"],
    },
    { market: "옛시장", genus: null, source: "퍼플", varieties: [] },
  ],
  markets: [
    {
      market: "음성",
      inheritMemo: true,
      readMemoVariety: true,
      gradeOrder: ["GRADE", "MEMO"],
      ignoredPrintedGrades: ["특"],
    },
    {
      market: "유통(양재)",
      inheritMemo: false,
      readMemoVariety: false,
      gradeOrder: ["VARIETY_SUFFIX", "GRADE", "MEMO"],
      ignoredPrintedGrades: [],
    },
  ],
  printedNamesAllowMemo: ["퍼플"],
  maxRounds: 6,
  auctionHouses: [
    { partnerId: 4, name: "음성", autoMatching: true, market: "음성" },
    { partnerId: 1, name: "고양", autoMatching: false },
    { name: "유통(양재)", autoMatching: true, market: "유통(양재)" },
  ],
};

test("round-trips saved rules without changes", () => {
  const draft = toAuctionRulesDraft(rules);
  assert.equal(countDraftChanges(rules, draft), 0);
  assert.deepEqual(draft.markets["음성"].gradeSlots, ["GRADE", "MEMO", ""]);
  const update = toAuctionRulesUpdate(rules, draft);
  assert.equal(update.version, 4);
  assert.deepEqual(update.markets[0].gradeOrder, ["GRADE", "MEMO"]);
  assert.deepEqual(update.varietyAliases, { 기타: "혼합" });
  assert.deepEqual(
    update.memoAliases.map((alias) => [alias.market, alias.source]),
    [
      ["옛시장", "퍼플"],
      ["음성", "레이디"],
    ],
  );
});

test("drops blank rows and rejects half-filled rows", () => {
  const draft = toAuctionRulesDraft(rules);
  draft.varietyAliases.push({ source: " ", target: "" });
  draft.markets["음성"].memoAliases.push({
    genus: "",
    source: "",
    varieties: "",
  });
  assert.deepEqual(toAuctionRulesUpdate(rules, draft).varietyAliases, {
    기타: "혼합",
  });

  draft.varietyAliases.push({ source: "지고", target: "" });
  assert.throws(
    () => toAuctionRulesUpdate(rules, draft),
    AuctionRulesDraftError,
  );
});

test("rejects empty or repeated grade order", () => {
  const draft = toAuctionRulesDraft(rules);
  draft.markets["음성"].gradeSlots = ["", "", ""];
  assert.throws(
    () => toAuctionRulesUpdate(rules, draft, { 음성: "음성" }),
    /음성의 규격 열/,
  );
  draft.markets["음성"].gradeSlots = ["GRADE", "", "GRADE"];
  assert.throws(() => toAuctionRulesUpdate(rules, draft), /같은 열/);
});

test("counts changed rule groups", () => {
  const draft = toAuctionRulesDraft(rules);
  draft.maxRounds = 7;
  draft.markets["음성"].inheritMemo = false;
  draft.markets["음성"].memoAliases[0].varieties = "핑크레이디";
  assert.equal(countDraftChanges(rules, draft), 3);
});

test("resolves the scope from the URL against listed houses", () => {
  assert.deepEqual(resolveAuctionRuleScope(null, rules.auctionHouses), {
    kind: "common",
  });
  assert.equal(
    resolveAuctionRuleScope("4", rules.auctionHouses).house.name,
    "음성",
  );
  assert.equal(
    resolveAuctionRuleScope("market:유통(양재)", rules.auctionHouses).house
      .market,
    "유통(양재)",
  );
  assert.deepEqual(resolveAuctionRuleScope("99", rules.auctionHouses), {
    kind: "common",
  });
});
