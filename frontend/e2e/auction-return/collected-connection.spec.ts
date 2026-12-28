import { expect, test, type BrowserContext, type Page } from "@playwright/test";

const reading = {
  auctionNumber: "154-250",
  itemName: "하늘별",
  grade: "상",
  quantity: 32,
  unitPrice: 11000,
  saleAmount: 352000,
  memo: "2송이",
  shipmentDate: "2026-03-16",
  reviewFields: [],
};
const lot = {
  lotId: 7,
  documentId: 12,
  varietyName: "하늘별",
  grade: "상",
  shipmentDate: "2026-03-16",
  quantity: 32,
};
const linked = {
  resultId: 90,
  status: "CONFIRMED",
  observationId: 900,
  source: reading,
  values: reading,
  allocations: [{ lotId: 7, quantity: 32 }],
  candidates: [],
  correctable: false,
  connection: {
    revision: 3,
    releasable: true,
    correctable: true,
    blockers: [] as object[],
    lots: [lot],
  },
};
const released = {
  ...linked,
  status: "MATCH_PENDING",
  allocations: [],
  correctable: true,
  connection: undefined,
  autoMatchExclusion: {
    unlinkedAt: "2026-03-20T01:00:00",
    unlinkedBy: "tester",
    reason: "다른 전표의 물건",
  },
};
const unlinkPreview = {
  revision: 3,
  blockers: [] as object[],
  lots: [
    {
      lotId: 7,
      varietyName: "하늘별",
      grade: "상",
      soldBefore: 92,
      soldAfter: 60,
      waitingBefore: 0,
      waitingAfter: 32,
    },
  ],
  documents: [{ documentId: 12, before: 5092000, after: 4740000 }],
};

/** One linked row whose detail is whatever `detail()` returns now. */
async function openLinkedRow(
  page: Page,
  context: BrowserContext,
  detail: () => object,
) {
  await context.addCookies([
    {
      name: "JSESSIONID",
      value: "isolated-ui-fixture",
      url: "http://127.0.0.1:13100",
    },
  ]);
  await page.route("**/api/auction-results/groups?**", (route) =>
    route.fulfill({
      json: {
        data: {
          items: [
            {
              auctionDate: "2026-03-18",
              auctionHouseId: 4,
              auctionHouseName: "가온경매장",
              resultCount: 1,
              confirmedCount: 1,
              pendingCount: 0,
              reviewCount: 0,
            },
          ],
          sourceConfigured: true,
          hasNext: false,
          totalElements: 1,
        },
      },
    }),
  );
  await page.route("**/api/auction-results/rows?**", (route) =>
    route.fulfill({
      json: {
        data: {
          items: [
            {
              ...reading,
              resultId: 90,
              documentId: "fixture-fax",
              originalPath: "fixture-fax/fax.tif",
              version: 2,
              pageNumber: 1,
              rowNumber: 1,
              checks: [],
              status: (detail() as { status: string }).status,
            },
          ],
          sourceConfigured: true,
          hasNext: false,
        },
      },
    }),
  );
  await page.route("**/api/auction-results/90", (route) =>
    route.fulfill({ json: { data: detail() } }),
  );
  await page.goto("/sales/auction-results");
  // Phones show the list first and the group after a tap.
  const row = page.getByRole("button", { name: /154-250 .*상세 보기/ });
  const group = page.getByRole("button", { name: /가온경매장/ }).first();
  await expect(row.or(group).first()).toBeVisible();
  if (!(await row.isVisible())) await group.click();
  await row.click();
}

test("a link is released with a reason after its effects are shown", async ({
  page,
  context,
}) => {
  let current: object = linked;
  let request: unknown;
  await page.route("**/api/auction-results/90/unlink/preview", (route) =>
    route.fulfill({ json: { data: unlinkPreview } }),
  );
  await page.route("**/api/auction-results/90/unlink", (route) => {
    request = route.request().postDataJSON();
    current = released;
    return route.fulfill({ json: { data: released } });
  });
  await openLinkedRow(page, context, () => current);

  await page.getByRole("button", { name: "연결 취소", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "이 연결을 취소할까요?" });
  const changes = dialog.getByRole("region", {
    name: "취소하면 이렇게 바뀝니다",
  });
  await expect(changes).toContainText("하늘별 상 대기 수량");
  await expect(changes).toContainText("4,740,000원");
  const save = dialog.getByRole("button", { name: "연결 취소" });
  await expect(save).toBeDisabled();
  await dialog.getByLabel("취소 사유").fill(" 다른 전표의 물건 ");
  await save.click();

  await expect(dialog).toHaveCount(0);
  expect(request).toEqual({ linkRevision: 3, reason: "다른 전표의 물건" });
  await expect(page.getByText("연결 취소 · 다른 전표의 물건")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "연결 취소", exact: true }),
  ).toHaveCount(0);
});

test("a correction keeps the link unless the person turns it off", async ({
  page,
  context,
}) => {
  let request: Record<string, unknown> | undefined;
  await page.route("**/api/auction-results/90/corrections/preview", (route) => {
    const { quantity, relink } = route.request().postDataJSON();
    return route.fulfill({
      json: {
        data: {
          ...unlinkPreview,
          relinkIssue: relink && quantity > 32 ? "QUANTITY_EXCEEDED" : null,
          lots: [
            {
              ...unlinkPreview.lots[0],
              soldAfter: relink ? 60 + quantity : 60,
            },
          ],
        },
      },
    });
  });
  await page.route("**/api/auction-results/90/corrections", (route) => {
    request = route.request().postDataJSON();
    return route.fulfill({ json: { data: linked } });
  });
  await openLinkedRow(page, context, () => linked);

  await page.getByRole("button", { name: "값 정정" }).click();
  const dialog = page.getByRole("dialog", { name: "판독값 정정" });
  const save = dialog.getByRole("button", { name: "정정 저장" });
  await dialog.getByLabel("정정 사유").fill("32가 아니라 12");
  await dialog.getByLabel("수량").fill("40");
  await expect(dialog.getByRole("alert")).toContainText("다시 연결을 끄면");
  await expect(save).toBeDisabled();
  await dialog.getByLabel("고친 뒤 같은 출하 품목에 다시 연결").uncheck();
  await expect(save).toBeEnabled();
  await dialog.getByLabel("고친 뒤 같은 출하 품목에 다시 연결").check();

  await dialog.getByLabel("수량").fill("12");
  await dialog.getByLabel("판매금액").fill("132000");
  await expect(dialog.getByText("판독값 352,000")).toBeVisible();
  await expect(
    dialog.getByRole("region", { name: "저장하면 이렇게 바뀝니다" }),
  ).toContainText("72분");
  await save.click();
  await expect(dialog).toHaveCount(0);
  expect(request).toMatchObject({
    linkRevision: 3,
    observationId: 900,
    relink: true,
    quantity: 12,
    saleAmount: 132000,
    memo: "2송이",
    reason: "32가 아니라 12",
  });
});

test("a blocked link shows why and what to do first", async ({
  page,
  context,
}) => {
  const blockers = [
    { reason: "RETURN_ARRIVAL", lotId: 7, arrivalDate: "2026-03-21" },
    { reason: "PROCEEDS_LINKED", lotId: 7, proceedsId: 5 },
  ];
  await page.route("**/api/auction-results/90/unlink/preview", (route) =>
    route.fulfill({ json: { data: { ...unlinkPreview, blockers } } }),
  );
  await openLinkedRow(page, context, () => ({
    ...linked,
    connection: { ...linked.connection, releasable: false, blockers },
  }));
  const open = page.getByRole("button", { name: "연결 취소", exact: true });
  await open.click();
  const dialog = page.getByRole("dialog", {
    name: "지금은 취소할 수 없습니다",
  });
  await expect(dialog.getByText("3월 21일에 농장으로")).toBeVisible();
  await expect(dialog.getByText("경매 대금이 연결됨")).toBeVisible();
  await expect(
    dialog.getByRole("link", { name: "도착 기록 보기" }),
  ).toHaveAttribute("href", /\/sales\/auction\?lotId=7/);
  await dialog.getByRole("button", { name: "닫기" }).last().click();
  await expect(open).toBeFocused();
});

test("a link someone else changed asks for a refresh", async ({
  page,
  context,
}) => {
  await page.route("**/api/auction-results/90/unlink/preview", (route) =>
    route.fulfill({ json: { data: unlinkPreview } }),
  );
  await page.route("**/api/auction-results/90/unlink", (route) =>
    route.fulfill({
      status: 409,
      json: {
        error: {
          code: "COLLECTED_RESULT_CHANGED",
          message: "다시 확인해주세요.",
          details: [],
        },
      },
    }),
  );
  await openLinkedRow(page, context, () => linked);
  await page.getByRole("button", { name: "연결 취소", exact: true }).click();
  await page.getByLabel("취소 사유").fill("잘못 연결함");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "연결 취소" })
    .click();
  await expect(page.getByText("다른 사람이 먼저 바꿈")).toBeVisible();
  await page.getByRole("button", { name: "새로고침" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("phones point to a wider screen instead", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openLinkedRow(page, context, () => linked);
  await expect(
    page.getByText("값 정정, 연결 취소와 제외는 PC·태블릿에서 할 수 있습니다."),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "값 정정" })).toBeHidden();
});
