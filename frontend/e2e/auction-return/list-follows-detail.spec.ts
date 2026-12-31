import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";

const control = "http://127.0.0.1:14100/__control";

test.beforeEach(async ({ request, context }) => {
  // Lot 42 is the 56th of the list: near the end of the third page of 20.
  await request.post(control, {
    data: { reset: true, auctionDocumentSeed: true, lotsBefore: 55 },
  });
  await context.addCookies([
    {
      name: "JSESSIONID",
      value: "isolated-ui-fixture",
      url: "http://127.0.0.1:13100",
    },
  ]);
});

async function listReads(request: APIRequestContext) {
  const response = await request.post(control, { data: {} });
  return (await response.json()).data.lotListReads as string[];
}

function selectedRow(page: Page) {
  return page.locator("tr[data-selected]");
}

const lotPage = (page: Page, number: number) =>
  page.getByRole("button", { name: `${number}페이지`, exact: true });

test("a link to a lot opens the list on its page, reading only that page", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 1440, height: 700 });
  await page.goto("/sales/slips?slipId=13&page=0");
  await page.getByRole("link", { name: "상세 보기", exact: true }).click();
  await expect(selectedRow(page)).toContainText("반환 테스트 품종");
  // The table is wider than its panel, so only the first cell can be in view as a whole.
  await expect(selectedRow(page).locator("td").first()).toBeInViewport({
    ratio: 1,
  });
  expect(
    await selectedRow(page).evaluate(
      (row) => row.closest("table")!.parentElement!.scrollTop,
    ),
  ).toBeGreaterThan(0);
  await expect(lotPage(page, 3)).toHaveAttribute("aria-current", "page");
  await expect(page).toHaveURL(/lotId=42.*&page=2/);
  expect(await listReads(request)).toEqual([
    "/api/auction-lots/42/position",
    "/api/auction-lots?page=2&size=20",
  ]);

  // Turning the page drops the selection instead of coming back to it.
  await lotPage(page, 1).click();
  await expect(selectedRow(page)).toContainText("다른 품종 1000");
  await expect(lotPage(page, 1)).toHaveAttribute("aria-current", "page");
  await expect(page).not.toHaveURL(/lotId=/);
});

test("a page in the URL without the lot moves to the page that holds it", async ({
  page,
}) => {
  await page.goto("/sales/auction?lotId=42&page=0");
  await expect(selectedRow(page)).toContainText("반환 테스트 품종");
  await expect(lotPage(page, 3)).toHaveAttribute("aria-current", "page");
  await expect(page).toHaveURL(/page=2/);
});

test("picking a row and a filtered list never look a position up", async ({
  page,
  request,
}) => {
  await page.goto("/sales/auction");
  await page.getByText("다른 품종 1003", { exact: true }).click();
  await expect(selectedRow(page)).toContainText("다른 품종 1003");
  await expect(page).toHaveURL(/lotId=1003&page=0/);
  await page.goto("/sales/auction?lotId=42&reviewOnly=true");
  await expect(page.getByText("다른 품종 1000", { exact: true })).toBeVisible();
  await expect(lotPage(page, 1)).toHaveAttribute("aria-current", "page");
  expect(
    (await listReads(request)).filter((path) => path.endsWith("/position")),
  ).toEqual([]);
});
