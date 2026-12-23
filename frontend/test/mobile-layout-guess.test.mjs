import assert from "node:assert/strict";
import test from "node:test";
import { guessMobileLayout } from "../src/shared/config/mobileLayout.ts";

const WEBKIT = "AppleWebKit/605.1.15 (KHTML, like Gecko)";

test("phones are drawn with the phone layout first", () => {
  assert.equal(
    guessMobileLayout(
      `Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) ${WEBKIT} Version/18.5 Mobile/15E148 Safari/604.1`,
    ),
    true,
  );
  assert.equal(
    guessMobileLayout(
      "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36",
    ),
    true,
  );
});

test("PCs and iPads, which report a Mac, are drawn with the desktop layout first", () => {
  assert.equal(
    guessMobileLayout(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36",
    ),
    false,
  );
  assert.equal(
    guessMobileLayout(
      `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${WEBKIT} Version/18.5 Safari/605.1.15`,
    ),
    false,
  );
});

test("Android tablets and missing user agents are left to the browser", () => {
  assert.equal(
    guessMobileLayout(
      "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36",
    ),
    null,
  );
  assert.equal(guessMobileLayout(null), null);
});
