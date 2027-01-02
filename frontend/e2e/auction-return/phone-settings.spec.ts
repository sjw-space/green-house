import { expect, test } from "@playwright/test";

const rules = {
  version: 3,
  maxRounds: 2,
  auctionHouses: [{ partnerId: 8, name: "가온경매장", autoMatching: true }],
  genusAliases: {},
  printedNamesAllowMemo: ["혼합"],
  varietyAliases: [{ source: "달 무리", target: "달무리", genus: "" }],
  houseRules: [],
  memoAliases: [],
};

test.beforeEach(async ({ context, page }) => {
  await context.addCookies([
    {
      name: "JSESSIONID",
      value: "isolated-ui-fixture",
      url: "http://127.0.0.1:13100",
    },
  ]);
  await page.route("**/api/auction-matching-rules", (route) =>
    route.fulfill({ json: { data: rules } }),
  );
});

test("a wide screen opens the first setting beside the list", async ({
  page,
}) => {
  await page.goto("/settings");
  await expect(page).toHaveURL(/\/settings\/font$/);
});

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("settings start with the list and rules not saved are asked about on the way back", async ({
    page,
  }) => {
    await page.goto("/settings");
    await page.getByRole("link", { name: /^글자 크기/ }).click();
    await expect(page).toHaveURL(/\/settings\/font$/);
    const back = page.getByRole("banner").getByText("설정", { exact: true });
    await back.click();
    await expect(page).toHaveURL(/\/settings$/);

    await page.getByRole("link", { name: /^공통 규칙/ }).click();
    const alias = page.getByRole("listitem").filter({ hasText: "달 무리" });
    await alias
      .getByRole("button", { name: "품종 이름 바꾸기 1행 삭제" })
      .click();
    await expect(alias).toHaveCount(0);
    await back.click();
    const ask = page.getByRole("dialog", { name: "수정한 내용을 버릴까요?" });
    await ask.getByRole("button", { name: "계속 수정" }).click();
    await expect(page).toHaveURL(/auction-matching$/);
    await expect(alias).toHaveCount(0);
    await back.click();
    await ask.getByRole("button", { name: "버리기", exact: true }).click();
    await expect(page).toHaveURL(/\/settings$/);
    await page.getByRole("link", { name: /^공통 규칙/ }).click();
    await expect(alias).toBeVisible();
  });
});
