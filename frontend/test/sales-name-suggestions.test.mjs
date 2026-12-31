import assert from "node:assert/strict";
import test from "node:test";
import {
  nameToRegister,
  withLastGroup,
  withSuggestedGroup,
} from "../src/features/sales/lib/salesNameSuggestions.ts";

const option = (value) => ({ value });

test("suggested names come first and are not repeated below", () => {
  assert.deepEqual(
    withSuggestedGroup(
      [option("2")],
      [option("1"), option("2"), option("3")],
      "다른 거래처",
    ),
    [
      { label: "사진과 비슷한 이름", options: [option("2")] },
      { label: "다른 거래처", options: [option("1"), option("3")] },
    ],
  );
});

test("without suggestions the list has no headings", () => {
  const others = [option("1")];
  assert.equal(withSuggestedGroup([], others, "다른 거래처"), others);
});

test("the typed name is offered before the one on the photo", () => {
  assert.equal(nameToRegister(" 새벽원예 ", "푸른농원", []), "새벽원예");
  assert.equal(nameToRegister("  ", "푸른농원", ["푸른난원"]), "푸른농원");
  assert.equal(nameToRegister("", "", ["푸른난원"]), null);
});

test("a registered name is not offered again whatever its spaces and case", () => {
  assert.equal(nameToRegister("푸른 난원", "", ["푸른난원"]), null);
  assert.equal(nameToRegister("abc 원예", "", ["ABC원예"]), null);
  assert.equal(nameToRegister("푸른", "", ["푸른난원"]), "푸른");
});

test("the last group stays in sight while it is short, and repeats nothing", () => {
  const suggested = withSuggestedGroup(
    [option("2")],
    [option("1")],
    "다른 품종",
  );
  assert.deepEqual(
    withLastGroup(suggested, "끝", [option("2"), option("3")]).at(-1),
    { label: "끝", options: [option("3")], pinned: true },
  );
  const many = ["3", "4", "5", "6"].map(option);
  assert.equal(withLastGroup([option("1")], "끝", many).at(-1).pinned, false);
  assert.deepEqual(withLastGroup([option("1")], "끝", [option("1")]), [
    option("1"),
  ]);
});
