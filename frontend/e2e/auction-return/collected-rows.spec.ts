import { expect, test, type BrowserContext, type Page } from "@playwright/test";

/** A white 1×1 PNG in place of the fax page. */
const PIXEL =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC";

type Row = Record<string, unknown> & { resultId: number; status: string };

const readRow: Row = {
  resultId: 90,
  auctionNumber: "201-80",
  itemName: "분홍나래",
  quantity: 34,
  unitPrice: 10000,
  saleAmount: 340000,
  documentId: "fixture-fax",
  originalPath: "fixture-fax/fax.tif",
  version: 1,
  pageNumber: 1,
  rowNumber: 1,
  reviewFields: [],
  checks: [],
  status: "MATCH_PENDING",
};
const addedRow: Row = {
  resultId: 91,
  auctionNumber: "201-40",
  itemName: "은빛고래",
  quantity: 20,
  unitPrice: 6000,
  saleAmount: 120000,
  added: true,
  status: "MATCH_PENDING",
};
const change = (reason: string) => ({
  reason,
  changedBy: "작업자",
  changedAt: "2026-03-21T10:00:00",
});

function detail(row: Row) {
  return {
    id: row.resultId,
    observationId: row.resultId * 10,
    status: row.status,
    source: row,
    values: row,
    allocations: [],
    candidates: [],
    correctable: row.status !== "EXCLUDED",
    excludable: row.status !== "EXCLUDED",
    exclusion: row.status === "EXCLUDED" ? change("두 번 읽음") : null,
    addition: row.added ? change("판독에서 빠짐") : null,
  };
}

/** One auction day whose rows are whatever `rows()` returns now. */
async function openDay(page: Page, context: BrowserContext, rows: () => Row[]) {
  await context.addCookies([
    {
      name: "JSESSIONID",
      value: "isolated-ui-fixture",
      url: "http://127.0.0.1:13100",
    },
  ]);
  await page.route("**/api/auction-results/groups?**", (route) => {
    const counted = rows().filter(({ status }) => status !== "EXCLUDED");
    return route.fulfill({
      json: {
        data: {
          items: [
            {
              auctionDate: "2026-03-20",
              auctionHouseId: 4,
              auctionHouseName: "가온경매장",
              resultCount: counted.length,
              confirmedCount: 0,
              pendingCount: counted.length,
              reviewCount: 0,
              excludedCount: rows().length - counted.length,
              totalSaleAmount: counted.reduce(
                (sum, { saleAmount }) => sum + Number(saleAmount),
                0,
              ),
              rowAddable: true,
            },
          ],
          sourceConfigured: true,
          hasNext: false,
          totalElements: 1,
        },
      },
    });
  });
  await page.route("**/api/auction-results/rows?**", (route) =>
    route.fulfill({
      json: {
        data: { items: rows(), sourceConfigured: true, hasNext: false },
      },
    }),
  );
  await page.route("**/api/auction-results/*/source-image?**", (route) =>
    route.fulfill({
      json: {
        data: {
          page: 1,
          pageCount: 1,
          width: 1,
          height: 1,
          contentBase64: PIXEL,
        },
      },
    }),
  );
  for (const id of [90, 91])
    await page.route(`**/api/auction-results/${id}`, (route) => {
      const row = rows().find(({ resultId }) => resultId === id);
      return route.fulfill({ json: { data: row && detail(row) } });
    });
  await page.goto("/sales/auction-results");
  const row = page.getByRole("button", { name: /201-80 .*상세 보기/ });
  const group = page.getByRole("button", { name: /가온경매장/ }).first();
  await expect(row.or(group).first()).toBeVisible();
  if (!(await row.isVisible())) await group.click();
  await row.click();
}

test("a row the reading missed is added beside the sheet", async ({
  page,
  context,
}) => {
  let rows = [readRow];
  let request: unknown;
  await page.route("**/api/auction-results/rows/preview", (route) => {
    const { auctionNumber, quantity, unitPrice } = route
      .request()
      .postDataJSON();
    return route.fulfill({
      json: {
        data: {
          saleAmount: quantity * unitPrice,
          groupTotalBefore: 340000,
          groupTotalAfter: 340000 + quantity * unitPrice,
          existing:
            auctionNumber === "201-80"
              ? { resultId: 90, excluded: false }
              : null,
        },
      },
    });
  });
  await page.route("**/api/auction-results/rows", (route) => {
    request = route.request().postDataJSON();
    rows = [readRow, addedRow];
    return route.fulfill({ json: { data: detail(addedRow) } });
  });
  await openDay(page, context, () => rows);

  await page.getByRole("button", { name: "줄 추가" }).click();
  const dialog = page.getByRole("dialog", { name: "결과 줄 추가" });
  await expect(
    dialog.getByRole("region", { name: "원본 결과지" }),
  ).toBeVisible();
  const save = dialog.getByRole("button", { name: "추가", exact: true });
  await dialog.getByLabel("경매번호").fill("201-80");
  await dialog.getByLabel("품종").fill("은빛고래");
  await dialog.getByLabel("수량", { exact: false }).first().fill("20");
  await dialog.getByLabel("단가").first().fill("6000");
  await dialog.getByLabel("추가 사유").fill("판독에서 빠짐");
  await expect(dialog.getByRole("alert")).toContainText("이미 있습니다");
  await expect(save).toBeDisabled();

  await dialog.getByLabel("경매번호").fill("201-40");
  await expect(
    dialog.getByRole("region", { name: "저장하면 이렇게 바뀝니다" }),
  ).toContainText("460,000원");
  await expect(dialog.getByText("120,000원", { exact: true })).toBeVisible();
  await save.click();

  await expect(dialog).toHaveCount(0);
  expect(request).toEqual({
    auctionHouseId: 4,
    auctionDate: "2026-03-20",
    auctionNumber: "201-40",
    itemName: "은빛고래",
    quantity: 20,
    unitPrice: 6000,
    reason: "판독에서 빠짐",
  });
  await expect(page.getByText("직접 추가 · 대기").last()).toBeVisible();
  await expect(
    page.getByRole("button", { name: /201-40 .*상세 보기/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("판독에서 빠짐 · 작업자 26-03-21")).toBeVisible();
});

test("an excluded row stays in the list and can be put back", async ({
  page,
  context,
}) => {
  let row = readRow;
  let request: unknown;
  await page.route("**/api/auction-results/90/exclude/preview", (route) =>
    route.fulfill({
      json: {
        data: {
          groupTotalBefore: 340000,
          groupTotalAfter: 0,
          connection: null,
        },
      },
    }),
  );
  await page.route("**/api/auction-results/90/exclude", (route) => {
    request = route.request().postDataJSON();
    row = { ...readRow, status: "EXCLUDED" };
    return route.fulfill({ json: { data: detail(row) } });
  });
  await page.route("**/api/auction-results/90/restore", (route) => {
    row = readRow;
    return route.fulfill({ json: { data: detail(row) } });
  });
  await openDay(page, context, () => [row]);

  await page.getByRole("button", { name: "제외", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "이 줄을 제외할까요?" });
  await expect(
    dialog.getByRole("region", { name: "제외하면 이렇게 바뀝니다" }),
  ).toContainText("대상에서 빠짐");
  const save = dialog.getByRole("button", { name: "제외", exact: true });
  await expect(save).toBeDisabled();
  await dialog.getByLabel("제외 사유").fill("두 번 읽음");
  await save.click();

  await expect(dialog).toHaveCount(0);
  expect(request).toEqual({ reason: "두 번 읽음" });
  await expect(page.getByText("제외됨").first()).toBeVisible();
  await expect(
    page.getByText("제외 사유: 두 번 읽음 · 작업자 26-03-21"),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "경매 결과 매칭" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "제외 취소" }).click();
  await expect(page.getByRole("button", { name: "제외 취소" })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "제외", exact: true }),
  ).toBeVisible();
});

test("excluding a linked row shows the link it releases, or why it cannot", async ({
  page,
  context,
}) => {
  let blockers: object[] = [];
  await page.route("**/api/auction-results/90/exclude/preview", (route) =>
    route.fulfill({
      json: {
        data: {
          groupTotalBefore: 340000,
          groupTotalAfter: 0,
          connection: {
            revision: 3,
            blockers,
            lots: [
              {
                lotId: 7,
                varietyName: "분홍나래",
                soldBefore: 34,
                soldAfter: 0,
                waitingBefore: 0,
                waitingAfter: 34,
              },
            ],
            documents: [{ documentId: 12, before: 340000, after: 0 }],
          },
        },
      },
    }),
  );
  await openDay(page, context, () => [{ ...readRow, status: "CONFIRMED" }]);
  await page.route("**/api/auction-results/90", (route) =>
    route.fulfill({
      json: {
        data: {
          ...detail({ ...readRow, status: "CONFIRMED" }),
          correctable: false,
          connection: {
            revision: 3,
            releasable: true,
            correctable: true,
            blockers: [],
            lots: [],
          },
        },
      },
    }),
  );
  await page.reload();
  const open = page.getByRole("button", { name: "제외", exact: true });
  await open.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("연결 취소까지 함께 처리합니다");
  await expect(dialog).toContainText("전표 #12 금액");
  await dialog.getByRole("button", { name: "돌아가기" }).click();

  blockers = [{ reason: "PROCEEDS_LINKED", lotId: 7, proceedsId: 5 }];
  await open.click();
  await expect(dialog).toContainText("지금은 제외할 수 없습니다");
  await expect(dialog).toContainText("경매 대금이 연결됨");
});

test("phones only show excluded rows", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openDay(page, context, () => [{ ...readRow, status: "EXCLUDED" }]);
  await expect(page.getByText(/제외 사유: 두 번 읽음/)).toBeVisible();
  await expect(
    page.getByText("제외 취소는 PC·태블릿에서 할 수 있습니다."),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "제외 취소" })).toBeHidden();
  await expect(page.getByRole("button", { name: "줄 추가" })).toBeHidden();
});

test("every row of a day is listed at once and the one in the URL is brought into view", async ({
  page,
  context,
}) => {
  // The longest day so far had 68 rows.
  const rows = [
    readRow,
    ...Array.from({ length: 66 }, (_, index) => ({
      ...readRow,
      resultId: 200 + index,
      auctionNumber: `202-${index + 1}`,
      rowNumber: index + 2,
    })),
    addedRow,
  ];
  const sizes = new Set<string | null>();
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname === "/api/auction-results/rows")
      sizes.add(url.searchParams.get("size"));
  });
  await openDay(page, context, () => rows);
  const list = page.getByRole("region", { name: "수집된 결과 행" });
  await expect(list.locator("tbody tr")).toHaveCount(68);
  await expect(list.getByRole("button", { name: "다음" })).toHaveCount(0);
  expect([...sizes]).toEqual(["100"]);

  await page.goto("/sales/auction-results?row=91");
  await expect(list.getByRole("cell", { name: "201-40" })).toBeInViewport();

  // A long list does not squeeze the tabs above it on a phone.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/sales/auction-results");
  await page
    .getByRole("button", { name: /가온경매장/ })
    .first()
    .click();
  await expect(list.getByRole("listitem")).toHaveCount(68);
  await expect(
    page
      .getByRole("group", { name: "결과 행 보기" })
      .getByRole("button", { name: /^전체/ }),
  ).toBeInViewport({ ratio: 0.9 });
});
