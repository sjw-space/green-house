import { expect, test, type Page } from "@playwright/test";

const sizes = [
  { name: "wide", width: 1440, height: 1000 },
  { name: "phone", width: 390, height: 844 },
];
const pageOf = (content: object[]) => ({
  data: {
    content,
    page: 0,
    size: 20,
    totalElements: content.length,
    totalPages: 1,
  },
});
const failed = {
  status: 503,
  json: { error: { code: "DOWN", message: "연결이 끊겼습니다." } },
};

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

/** The buttons drawn by the server do nothing until the page's script is ready. */
async function openDetail(page: Page, path: string, row: string) {
  const ready = page.waitForResponse("**/api/auth/me");
  await page.goto(path);
  await ready;
  if (page.viewportSize()!.width < 1024)
    await page
      .getByRole("button", { name: new RegExp(row) })
      .filter({ visible: true })
      .first()
      .click();
}

const discard = (page: Page) =>
  page.getByRole("dialog", { name: "작성 중인 내용을 버리고 닫을까요?" });

/** `취소` on wide screens, `‹` on phones. */
const leave = (page: Page, title: string, back: string) =>
  page.getByRole("dialog", { name: title }).getByRole("button", {
    name: page.viewportSize()!.width < 1024 ? back : "취소",
    exact: true,
  });

for (const size of sizes)
  test(`${size.name}: a partner is edited in a window over its detail`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    const sent: unknown[] = [];
    await page.route("**/api/business-partners/7", (route) => {
      sent.push(route.request().postDataJSON());
      return sent.length === 1
        ? route.fulfill(failed)
        : route.fulfill({
            json: {
              data: {
                id: 7,
                name: "수납 테스트 거래처",
                partnerType: "RETAIL",
                active: true,
                memo: "새 메모",
              },
            },
          });
    });
    await openDetail(page, "/sales/partners", "수납 테스트 거래처");
    const edit = page.getByRole("button", { name: "기본 정보 수정" });
    await edit.click();
    const dialog = page.getByRole("dialog", { name: "거래처 수정" });
    await expect(dialog.getByLabel("거래처명")).toHaveValue(
      "수납 테스트 거래처",
    );
    await expect(dialog.getByRole("radio", { name: "도매" })).toBeChecked();

    // Nothing changed: it closes at once. Something did: it asks.
    await leave(page, "거래처 수정", "수납 테스트 거래처").click();
    await expect(dialog).toHaveCount(0);
    await edit.click();
    await dialog.getByLabel("메모").fill("버릴 메모");
    await leave(page, "거래처 수정", "수납 테스트 거래처").click();
    await discard(page).getByRole("button", { name: "버리고 닫기" }).click();
    await expect(dialog).toHaveCount(0);
    await edit.click();
    await expect(dialog.getByLabel("메모")).toHaveValue("");

    await dialog.getByRole("radio", { name: "소매" }).check();
    await dialog.getByLabel("메모").fill("새 메모");
    const save = dialog.getByRole("button", { name: "저장", exact: true });
    await expect(save).toBeInViewport({ ratio: 1 });
    await save.click();
    await expect(dialog.getByText(/연결이 끊겼습니다/)).toBeVisible();
    await expect(dialog.getByLabel("메모")).toHaveValue("새 메모");
    await save.click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByText("거래처 정보 저장 완료")).toBeVisible();
    expect(sent[1]).toMatchObject({ partnerType: "RETAIL", memo: "새 메모" });
  });

test("print settings of an auction house are edited in a window", async ({
  page,
}) => {
  const house = {
    id: 7,
    name: "테스트 공판장",
    partnerType: "AUCTION_HOUSE",
    active: true,
    creditBalance: 0,
    receivableBalance: 0,
  };
  await page.route("**/api/business-partners/page?**", (route) =>
    route.fulfill({ json: pageOf([house]) }),
  );
  const sent: unknown[] = [];
  await page.route(
    "**/api/business-partners/7/settlement-settings",
    (route) => {
      if (route.request().method() === "GET") return route.fallback();
      const body = route.request().postDataJSON();
      sent.push(body);
      return route.fulfill({
        json: { data: { id: 1, partnerId: 7, ...body } },
      });
    },
  );
  // The first page comes from the server: searching asks for it again.
  await openDetail(page, "/sales/partners", "공판장");
  const search = page.getByPlaceholder("거래처명, 대표자명, 연락처, 메모");
  await search.fill("공판장");
  await search.press("Enter");
  await expect(
    page.getByRole("heading", { name: "테스트 공판장" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "인쇄 설정 수정" }).click();
  const dialog = page.getByRole("dialog", { name: "인쇄 설정 수정" });
  await dialog
    .getByLabel("기본 양식")
    .selectOption({ label: "양재 경매장 출하 양식" });
  await dialog.getByLabel("출하자 코드").fill("A-102");
  await dialog.getByRole("button", { name: "저장", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText("인쇄 설정 저장 완료")).toBeVisible();
  await expect(
    page.getByText("양재 경매장 출하 양식", { exact: true }),
  ).toBeVisible();
  // The values that this window does not show go back as they were.
  expect(sent).toMatchObject([
    {
      printTemplate: "YANGJAE_AUCTION_SHIPMENT",
      shipperCode: "A-102",
      settlementUnit: "SALES_SLIP",
    },
  ]);
});

for (const size of sizes)
  test(`${size.name}: a material is edited in a window and stays there when the save fails`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    const material = {
      id: 5,
      materialCode: "M-5",
      code: "M-5",
      category: "비료",
      name: "테스트 비료",
      manufacturer: "가나상사",
      specification: "20kg",
      stockQuantity: "3포",
      storageLocation: "창고",
      usage: null,
      active: true,
      createdAt: "2026-10-01T00:00:00",
      updatedAt: "2026-10-01T00:00:00",
    };
    await page.route("**/api/materials?**", (route) =>
      route.fulfill({ json: pageOf([material]) }),
    );
    const sent: unknown[] = [];
    await page.route("**/api/materials/5", (route) => {
      sent.push(route.request().postDataJSON());
      return sent.length === 1
        ? route.fulfill(failed)
        : route.fulfill({ json: { data: material } });
    });
    await openDetail(page, "/inventory/material", "테스트 비료");
    await page.getByRole("button", { name: "수정", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "자재 수정" });
    await expect(dialog.getByLabel("자재명")).toHaveValue("테스트 비료");
    await expect(dialog.getByLabel("자재 종류")).toHaveValue("비료");
    await dialog.getByLabel("현재 수량").fill("2포");
    await dialog.getByRole("button", { name: "저장", exact: true }).click();
    await expect(dialog.getByRole("alert")).toBeVisible();
    await expect(dialog.getByLabel("현재 수량")).toHaveValue("2포");
    await dialog.getByRole("button", { name: "저장", exact: true }).click();
    await expect(dialog).toHaveCount(0);
    expect(sent[1]).toMatchObject({
      name: "테스트 비료",
      stockQuantity: "2포",
      manufacturer: "가나상사",
    });
  });
