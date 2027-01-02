import { expect, test, type Locator, type Page } from "@playwright/test";
import { chooseSlipOption, openSlipForm } from "./slip-form";

const varieties = [
  "하늘별",
  "은빛고래",
  "달무리",
  "미니퍼플",
  "파이어버드",
].map((name, index) => ({
  id: 9 + index,
  code: `V-${index}`,
  name,
  genus: "가상속",
  alias: null,
  defaultPotSize: null,
  color: null,
  active: true,
  description: null,
  memo: null,
  connectedGroupCount: 0,
  totalQuantity: 0,
  saleableQuantity: 0,
  recentInboundDate: null,
  recentWorkDate: null,
  createdAt: "2026-10-01T00:00:00",
  updatedAt: "2026-10-01T00:00:00",
}));

test.beforeEach(async ({ request, context, page }) => {
  await request.post("http://127.0.0.1:14100/__control", {
    data: { reset: true },
  });
  await context.addCookies([
    {
      name: "JSESSIONID",
      value: "isolated-ui-fixture",
      url: "http://127.0.0.1:13100",
    },
  ]);
  await page.route("**/api/varieties?**", (route) =>
    route.fulfill({
      json: {
        data: {
          content: varieties,
          page: 0,
          size: 20,
          totalElements: varieties.length,
          totalPages: 1,
        },
      },
    }),
  );
  await page.route(/\/api\/varieties\/\d+\/(orchid-groups|merges)$/, (route) =>
    route.fulfill({ json: { data: [] } }),
  );
});

/** The narrowest list, so that a name and its genus fit on one line. */
const LIST_WIDTH = 320;

/** The options open right under (or over) their field, as wide as it or wider, and are not cut off. */
async function expectMenuAtField(page: Page, input: Locator) {
  const menu = page.getByRole("listbox");
  if (!(await menu.isVisible())) await input.click();
  const option = menu.getByRole("option").first();
  await expect(option).toBeVisible();
  await expect(option).toBeInViewport({ ratio: 0.9 });
  const field = (await input
    .locator('xpath=ancestor::*[contains(@class, "-control")][1]')
    .boundingBox())!;
  const list = (await menu.boundingBox())!;
  expect(Math.abs(list.x - field.x)).toBeLessThan(3);
  expect(Math.abs(list.width - Math.max(field.width, LIST_WIDTH))).toBeLessThan(
    3,
  );
  expect(list.x + list.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  const under = list.y - (field.y + field.height);
  const over = field.y - (list.y + list.height);
  expect(Math.max(under, over)).toBeGreaterThanOrEqual(0);
  expect(Math.max(under, over)).toBeLessThan(16);
}

// A centred window is moved further from the edges on a wide screen than on a narrow one.
for (const viewport of [
  { width: 1920, height: 950 },
  { width: 1366, height: 700 },
]) {
  test.describe(`${viewport.width}px`, () => {
    test.use({ viewport });

    test("the options of a new slip open at their fields", async ({ page }) => {
      await page.goto("/sales/slips");
      const form = await openSlipForm(page);
      await chooseSlipOption(form, "기록만 등록");
      await chooseSlipOption(form, "경매 판매");
      await expectMenuAtField(
        page,
        form.getByRole("combobox", { name: "경매장", exact: true }),
      );
      await page.getByRole("listbox").getByRole("option").first().click();
      await expect(page.getByRole("listbox")).toHaveCount(0);
      await expectMenuAtField(
        page,
        form.getByRole("combobox", { name: /^품종명 \/ 속/ }),
      );
    });

    test("the options for merging varieties open at their field", async ({
      page,
    }) => {
      await page.goto("/inventory/variety");
      const merge = page.getByRole("button", { name: "합치기", exact: true });
      const dialog = page.getByRole("dialog", { name: "품종 합치기" });
      // The button drawn by the server does nothing until the page's script is ready.
      await expect(async () => {
        if (!(await dialog.isVisible())) await merge.click({ timeout: 1500 });
        await expect(dialog).toBeVisible({ timeout: 1500 });
      }).toPass({ timeout: 15000 });
      await expectMenuAtField(
        page,
        dialog.getByRole("combobox", { name: "합칠 품종" }),
      );
    });
  });
}
