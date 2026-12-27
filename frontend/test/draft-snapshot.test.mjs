import assert from "node:assert/strict";
import { test } from "node:test";
import { draftSnapshot } from "../src/shared/lib/draftSnapshot.ts";

const same = (a, b) => assert.equal(draftSnapshot(a), draftSnapshot(b));
const differs = (a, b) => assert.notEqual(draftSnapshot(a), draftSnapshot(b));

test("빈 글자와 없는 값은 같은 것으로 본다", () => {
  same({ name: "가", memo: "" }, { name: "가", memo: null });
  same({ name: "가", memo: "" }, { name: "가" });
});

test("필드 순서는 상관없다", () => {
  same({ a: 1, b: { c: 2, d: 3 } }, { b: { d: 3, c: 2 }, a: 1 });
});

test("값이 바뀌면 다르다", () => {
  differs({ name: "가" }, { name: "나" });
  differs({ name: "가" }, { name: "" });
  differs({ quantity: 0 }, { quantity: "" });
  differs({ checked: false }, { checked: true });
  differs({ rows: ["a", "b"] }, { rows: ["b", "a"] });
});
