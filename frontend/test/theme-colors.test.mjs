import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { THEME_COLORS } from "../src/shared/config/colors.ts";

const css = readFileSync(
  new URL("../src/app/globals.css", import.meta.url),
  "utf8",
);
const root = css.match(/^:root \{\n([\s\S]*?)^\}/m)[1];
const named = new Map(
  [...root.matchAll(/--([\w-]+): (#[0-9a-f]{6});/g)].map(([, name, value]) => [
    name,
    value,
  ]),
);

test("colours written as values are those of globals.css", () => {
  for (const [name, value] of Object.entries(THEME_COLORS))
    assert.equal(value, named.get(name), name);
});

test("every named colour is its own and has a class", () => {
  assert.equal(new Set(named.values()).size, named.size);
  for (const name of named.keys())
    assert.ok(css.includes(`--color-${name}: var(--${name});`), name);
});

test("globals.css writes no other colour below the names", () => {
  const values = new Set([...named.values(), "#ffffff", "#000"]);
  const rest = css.slice(css.indexOf(root) + root.length);
  for (const [, value] of rest.matchAll(/(?:#|%23)([0-9a-f]{3,8})\b/g))
    assert.ok(values.has(`#${value}`), value);
});
