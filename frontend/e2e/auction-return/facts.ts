import type { Locator, Page } from "@playwright/test";

/** The value under its name on a card of a window. */
export function fact(scope: Page | Locator, name: string) {
  return scope.locator("dl > div").filter({ hasText: name }).locator("dd");
}
