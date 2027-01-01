import { expect, test, type Page } from "@playwright/test";

test.beforeEach(async ({ request, context }) => {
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
});

async function openRegister(page: Page) {
  // The list comes with the page, before its buttons work: this request is the first of the browser.
  const ready = page.waitForResponse("**/api/auth/me");
  await page.goto("/sales/partners");
  await ready;
  await page.getByRole("button", { name: "거래처 등록", exact: true }).click();
  return page.getByRole("dialog", { name: "거래처 등록", exact: true });
}

for (const size of [
  { name: "wide", width: 1440, height: 1000 },
  { name: "phone", width: 390, height: 844 },
])
  test(`${size.name}: a partner is saved with the type that was picked`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    const sent: unknown[] = [];
    await page.route("**/api/business-partners", (route) => {
      sent.push(route.request().postDataJSON());
      return route.fulfill({
        status: 201,
        json: {
          data: { id: 7, name: "푸른농원", partnerType: "AUCTION_HOUSE" },
        },
      });
    });
    const dialog = await openRegister(page);
    const save = dialog.getByRole("button", { name: "거래처 저장" });

    // Without a name the browser stops the save.
    await save.click();
    await expect(dialog.getByLabel("거래처명")).toBeFocused();
    expect(sent).toHaveLength(0);

    await dialog.getByLabel("거래처명").fill("푸른농원");
    await expect(dialog.getByRole("radio", { name: "도매" })).toBeChecked();
    await dialog.getByRole("radio", { name: "경매장" }).check();
    await dialog.getByLabel("별칭").fill("푸른, 푸른원");
    await dialog.getByLabel("전화번호").fill("010-0000-0000");
    await expect(save).toBeInViewport({ ratio: 1 });
    await save.click();
    await expect(dialog).toHaveCount(0);
    expect(sent).toMatchObject([
      {
        name: "푸른농원",
        partnerType: "AUCTION_HOUSE",
        alias: "푸른, 푸른원",
        phone: "010-0000-0000",
      },
    ]);
  });

test("a picked type alone is asked about before it is dropped", async ({
  page,
}) => {
  const dialog = await openRegister(page);
  await dialog.getByRole("radio", { name: "소매" }).check();
  await dialog.getByRole("button", { name: "취소", exact: true }).click();
  await page
    .getByRole("dialog", { name: "작성 중인 내용을 버리고 닫을까요?" })
    .getByRole("button", { name: "버리고 닫기" })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "거래처 등록", exact: true }).click();
  await expect(dialog.getByRole("radio", { name: "도매" })).toBeChecked();
});
