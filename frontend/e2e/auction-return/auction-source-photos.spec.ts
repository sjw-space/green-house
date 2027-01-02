import {
  expect,
  test,
  type BrowserContext,
  type Page,
  type Route,
} from "@playwright/test";

const PIXEL =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const data = (route: Route, value: unknown) =>
  route.fulfill({ json: { data: value, message: null } });

const sheet = (row: number, page = 1) => ({
  documentId: "sheet-1007",
  page,
  row,
});
const line = (id: number, unitPrice: number) => ({
  id,
  quantity: 10,
  unitPrice,
  amount: 10 * unitPrice,
});

/** One lot: shipped on slip #87, auctioned on 10-05 without a sheet and on 10-07 with one. */
async function openFixture(page: Page, context: BrowserContext) {
  await context.addCookies([
    {
      name: "JSESSIONID",
      value: "isolated-ui-fixture",
      url: "http://127.0.0.1:13100",
    },
  ]);
  await page.request.post("http://127.0.0.1:14100/__control", {
    data: {
      reset: true,
      lotOverride: {
        shippedQuantity: 30,
        soldQuantity: 20,
        waitingQuantity: 10,
        followUpAttemptId: null,
        attempts: [
          {
            id: 1,
            attemptNo: 1,
            auctionDate: "2026-10-05",
            attemptStatus: "FAILED",
            resultLines: [{ id: 11, quantity: 30, unitPrice: 0, amount: 0 }],
          },
          {
            id: 2,
            attemptNo: 2,
            auctionDate: "2026-10-07",
            attemptStatus: "PARTIALLY_SOLD",
            resultLines: [line(21, 5000), line(22, 4000)],
          },
        ],
      },
    },
  });
  await page.route("**/api/auction-lots/42/sources", (route) =>
    data(route, {
      slipId: 87,
      auctionHouseId: 4,
      attempts: [
        { attemptId: 1, sheets: [], lines: [] },
        {
          attemptId: 2,
          sheets: [{ documentId: "sheet-1007", resultId: 502, page: 1 }],
          lines: [
            {
              lineId: 21,
              resultId: 502,
              auctionNumber: "12-20",
              position: sheet(2),
            },
            {
              lineId: 22,
              resultId: 503,
              auctionNumber: "12-30",
              position: sheet(3),
            },
          ],
        },
      ],
    }),
  );
  await page.route("**/api/sales-slips/*/source-photo/info", (route) =>
    data(route, { fileName: "slip.png", contentType: "image/png" }),
  );
  await page.route("**/api/sales-slips/*/source-photo", (route) =>
    data(route, { contentType: "image/png", contentBase64: PIXEL }),
  );
  await page.route("**/api/auction-results/*/source-image?**", (route) =>
    data(route, {
      page: Number(new URL(route.request().url()).searchParams.get("page")),
      pageCount: 2,
      width: 1700,
      height: 2200,
      contentBase64: PIXEL,
    }),
  );
  await page.route("**/api/business-partners/options?**", (route) =>
    data(route, {
      content: [
        { id: 4, name: "음성", active: true },
        { id: 5, name: "고양", active: true },
        { id: 6, name: "옛 경매장", active: false },
      ],
      page: 0,
      size: 100,
      totalElements: 3,
      totalPages: 1,
    }),
  );
}

async function mockMatching(page: Page) {
  await page.route("**/api/auction-matching/entry?**", (route) =>
    data(route, {
      marketId: 4,
      market: "음성",
      date: "2026-10-01",
      lotId: 42,
      slipId: 87,
      groupKey: "1".padStart(19, "0"),
    }),
  );
  const result = (resultId: number, row: number, pageNumber = 1) => ({
    resultId,
    observationId: resultId + 1000,
    auctionNumber: `12-${resultId - 500}0`,
    item: "기타란",
    grade: "특상",
    quantity: 10,
    unitPrice: 5000,
    saleAmount: 50000,
    state: "UNLINKED",
    selectable: true,
    sheet: sheet(row, pageNumber),
  });
  const lots = (marketId: string) =>
    marketId === "4"
      ? [
          {
            shipmentId: 1,
            slipId: 87,
            shipmentDate: "2026-10-01",
            lots: [
              { lotId: 42, variety: "가 품종", shipped: 30, waiting: 10 },
              { lotId: 43, variety: "나 품종", shipped: 20, waiting: 20 },
            ],
          },
        ]
      : [
          {
            shipmentId: 9,
            slipId: 90,
            shipmentDate: "2026-10-02",
            lots: [{ lotId: 60, variety: "다 품종", shipped: 5, waiting: 5 }],
          },
        ];
  await page.route("**/api/auction-matching/shipments?**", (route) => {
    const query = new URL(route.request().url()).searchParams;
    return data(route, {
      shipmentGroups:
        query.get("direction") === "INITIAL"
          ? lots(query.get("marketId") ?? "")
          : [],
      connections: [],
    });
  });
  await page.route("**/api/auction-matching/results?**", (route) => {
    const query = new URL(route.request().url()).searchParams;
    return data(route, {
      auctionGroups:
        query.get("direction") === "INITIAL" && query.get("marketId") === "4"
          ? [
              {
                auctionDate: "2026-10-07",
                linkedCount: 0,
                results: [result(502, 2), result(503, 3), result(504, 1, 2)],
              },
            ]
          : [],
      connections: [],
    });
  });
  await page.route("**/api/auction-matching/check?**", (route) =>
    data(route, { confirmable: true, issues: [] }),
  );
  await page.route(/\/api\/auction-results\/50\d$/, (route) =>
    data(route, { candidates: [], confirmable: false }),
  );
}

test("a timeline row shows its slip or result sheet over the lot list", async ({
  page,
  context,
}) => {
  await openFixture(page, context);
  await page.goto("/sales/auction?lotId=42");
  const shipped = page.getByRole("button", { name: /출하 30분.*사진 보기/ });
  const second = page.getByRole("button", { name: /2차 부분 낙찰.*사진 보기/ });
  await expect(second).toContainText("12-20");
  // An auction without a received sheet is a plain line.
  await expect(page.getByText("1차 유찰")).toBeVisible();
  await expect(page.getByRole("button", { name: /1차 유찰/ })).toHaveCount(0);

  await second.click();
  const sheetPhoto = page.getByRole("region", { name: "결과지 사진" });
  await expect(second).toHaveAttribute("aria-pressed", "true");
  await expect(sheetPhoto.getByText("1쪽 2·3행")).toBeVisible();
  await expect(
    sheetPhoto.getByRole("img", { name: "경매 결과지 1쪽 사진" }),
  ).toBeVisible();
  await sheetPhoto.getByRole("button", { name: "다음 쪽" }).click();
  await expect(
    sheetPhoto.getByRole("img", { name: "경매 결과지 2쪽 사진" }),
  ).toBeVisible();
  await expect(
    sheetPhoto.getByRole("link", { name: "경매 결과 화면에서 보기" }),
  ).toHaveAttribute(
    "href",
    `/sales/auction-results?${new URLSearchParams({
      group: '["2026-10-07",4]',
      row: "502",
      panel: "detail",
    })}`,
  );

  await shipped.click();
  const slipPhoto = page.getByRole("region", { name: "전표 #87 사진" });
  await expect(
    slipPhoto.getByRole("img", { name: "전표 #87 사진" }),
  ).toBeVisible();
  await expect(second).toHaveAttribute("aria-pressed", "false");
  const zoom = slipPhoto.getByRole("button", { name: "크게 보기" });
  await zoom.click();
  await page.keyboard.press("Escape");
  await expect(zoom).toBeFocused();

  await slipPhoto.getByRole("button", { name: "목록으로" }).click();
  await expect(slipPhoto).toHaveCount(0);
  await expect(shipped).toBeFocused();
});

test("the matching window keeps the photo of the last choice beside the lists", async ({
  page,
  context,
}) => {
  await openFixture(page, context);
  await mockMatching(page);
  await page.goto("/sales/auction?lotId=42");
  await page.getByRole("button", { name: "경매 결과 매칭" }).click();
  const dialog = page.getByRole("dialog", { name: "경매 결과 매칭" });
  const photo = dialog.getByRole("region", { name: "사진" });
  const slip = photo.getByRole("button", { name: "전표 #87", exact: true });
  const result = photo.getByRole("button", { name: "결과지 26-10-07" });

  await expect(slip).toHaveAttribute("aria-pressed", "true");
  await expect(photo.getByRole("img", { name: "전표 #87 사진" })).toBeVisible();

  await dialog.getByRole("checkbox", { name: "12-20 선택" }).check();
  await dialog.getByRole("checkbox", { name: "12-30 선택" }).check();
  await expect(result).toHaveAttribute("aria-pressed", "true");
  await expect(photo.getByText("고른 줄 1쪽 2·3행")).toBeVisible();
  // Pressing a row turns to the page it is printed on.
  await dialog.getByRole("button", { name: "12-40", exact: true }).click();
  await expect(
    photo.getByRole("img", { name: "경매 결과지 2쪽 사진" }),
  ).toBeVisible();

  await dialog.getByRole("button", { name: "출하 품목 #43 선택" }).click();
  await expect(slip).toHaveAttribute("aria-pressed", "true");
  await result.click();
  await expect(
    photo.getByRole("img", { name: "경매 결과지 1쪽 사진" }),
  ).toBeVisible();
});

test("the large photo turns pages, changes paper and moves with the wheel", async ({
  page,
  context,
}) => {
  await openFixture(page, context);
  await mockMatching(page);
  await page.goto("/sales/auction?lotId=42");
  await page.getByRole("button", { name: "경매 결과 매칭" }).click();
  const matching = page.getByRole("dialog", { name: "경매 결과 매칭" });
  await matching.getByRole("checkbox", { name: "12-20 선택" }).check();
  const open = matching.getByRole("button", { name: "크게 보기" });
  await open.click();

  const large = page.getByRole("dialog", { name: "사진 크게 보기" });
  const area = large.getByRole("region", { name: "크게 본 사진" });
  const scrolled = () =>
    area.evaluate(({ scrollLeft, scrollTop }) => [scrollLeft, scrollTop]);
  const widthOf = async (name: string) =>
    (await large.getByRole("img", { name }).boundingBox())!.width;
  await expect(large.getByText("고른 줄 1쪽 2행")).toBeVisible();
  await expect(
    large.getByRole("button", { name: "너비 맞춤" }),
  ).toHaveAttribute("aria-pressed", "true");
  const reading = await widthOf("경매 결과지 1쪽 사진");

  // The wheel moves the photo and does not enlarge it.
  const box = (await area.boundingBox())!;
  const spot = [box.x + box.width * 0.6, box.y + box.height * 0.6] as const;
  await page.mouse.move(...spot);
  await page.mouse.wheel(0, 120);
  await expect.poll(scrolled).toEqual([0, 120]);
  expect(await widthOf("경매 결과지 1쪽 사진")).toBe(reading);

  // Two presses enlarge the spot that was pressed.
  const spotOnPhoto = async () => {
    const photo = (await large.getByRole("img").boundingBox())!;
    return (spot[1] - photo.y) / photo.height;
  };
  const before = await spotOnPhoto();
  await page.mouse.dblclick(...spot);
  await expect
    .poll(() => widthOf("경매 결과지 1쪽 사진"))
    .toBeCloseTo(reading * 2, 0);
  expect(await spotOnPhoto()).toBeCloseTo(before, 2);
  await page.mouse.down();
  await page.mouse.move(spot[0], spot[1] - 50, { steps: 3 });
  const [, top] = await scrolled();
  await page.mouse.up();
  await page.mouse.move(...spot);
  expect(top).toBeGreaterThan(120);

  await large.getByRole("button", { name: "다음 쪽" }).click();
  await expect(
    large.getByRole("img", { name: "경매 결과지 2쪽 사진" }),
  ).toBeVisible();
  expect(await scrolled()).toEqual([0, 0]);
  await page.keyboard.press("0");
  await expect.poll(() => widthOf("경매 결과지 2쪽 사진")).toBe(reading);
  await large.getByRole("button", { name: "전표 #87" }).click();
  await expect(large.getByRole("img", { name: "전표 #87 사진" })).toBeVisible();
  await expect(large.getByRole("button", { name: "다음 쪽" })).toHaveCount(0);

  // Only the large photo closes, and the pane shows the same paper.
  await page.keyboard.press("Escape");
  await expect(large).toHaveCount(0);
  await expect(open).toBeFocused();
  await expect(
    matching.getByRole("img", { name: "전표 #87 사진" }),
  ).toBeVisible();
});

test("the photo pane of the matching window stays off once turned off", async ({
  page,
  context,
}) => {
  await openFixture(page, context);
  await mockMatching(page);
  await page.goto("/sales/auction?lotId=42");
  const open = page.getByRole("button", { name: "경매 결과 매칭" });
  await open.click();
  const dialog = page.getByRole("dialog", { name: "경매 결과 매칭" });
  const photo = dialog.getByRole("region", { name: "사진" });
  const toggle = dialog.getByRole("checkbox", { name: "사진 보기" });
  const results = dialog.getByRole("region", { name: "경매 결과 목록" });
  await expect(photo).toBeVisible();
  const narrow = (await results.boundingBox())!.width;

  // The lists and the photo share the width as the last drag left it.
  const handle = dialog.getByRole("separator", {
    name: "목록과 사진 너비 조절",
  });
  const x = (await handle.boundingBox())!.x;
  await page.mouse.move(x + 4, 500);
  await page.mouse.down();
  await page.mouse.move(x - 96, 500, { steps: 4 });
  await page.mouse.up();
  const dragged = (await handle.boundingBox())!.x;
  expect(Math.abs(dragged - x + 100)).toBeLessThan(3);
  await dialog.getByRole("button", { name: "창 닫기" }).click();
  await open.click();
  await expect(handle).toBeVisible();
  expect(Math.abs((await handle.boundingBox())!.x - dragged)).toBeLessThan(2);

  await toggle.uncheck();
  await expect(photo).toHaveCount(0);
  expect((await results.boundingBox())!.width).toBeGreaterThan(narrow * 1.5);
  await dialog.getByRole("checkbox", { name: "12-40 선택" }).check();
  await dialog.getByRole("combobox", { name: "경매장" }).selectOption("고양");
  await expect(photo).toHaveCount(0);

  await page.reload();
  await open.click();
  await expect(toggle).not.toBeChecked();
  await expect(photo).toHaveCount(0);

  // Turned on again, it shows what is chosen by then.
  await dialog.getByRole("checkbox", { name: "12-40 선택" }).check();
  await toggle.check();
  await expect(
    photo.getByRole("img", { name: "경매 결과지 2쪽 사진" }),
  ).toBeVisible();
});

test("the matching window lists another auction house and comes back", async ({
  page,
  context,
}) => {
  await openFixture(page, context);
  await mockMatching(page);
  await page.goto("/sales/auction?lotId=42");
  await page.getByRole("button", { name: "경매 결과 매칭" }).click();
  const dialog = page.getByRole("dialog", { name: "경매 결과 매칭" });
  const house = dialog.getByRole("combobox", { name: "경매장" });
  const lot = dialog.getByRole("button", { name: "출하 품목 #42 선택" });
  await expect(lot).toHaveAttribute("aria-pressed", "true");
  await expect(house.getByRole("option")).toHaveText(["음성", "고양"]);

  await house.selectOption("고양");
  const other = dialog.getByRole("button", { name: "출하 품목 #60 선택" });
  await expect(other).toHaveAttribute("aria-pressed", "false");
  await expect(lot).toHaveCount(0);
  await expect(dialog.getByText("표시할 경매 결과가 없습니다.")).toBeVisible();
  await expect(
    dialog
      .getByRole("group", { name: "연결할 출하 품목" })
      .getByText("출하 품목을 고르세요"),
  ).toBeVisible();
  await expect(dialog.getByText("받은 결과지 사진이 없습니다.")).toBeVisible();

  await house.selectOption("음성");
  await expect(lot).toHaveAttribute("aria-pressed", "true");
});

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("photos open on a screen of their own", async ({ page, context }) => {
    await openFixture(page, context);
    await mockMatching(page);
    await page.goto("/sales/auction?lotId=42&panel=detail");
    const second = page.getByRole("button", {
      name: /2차 부분 낙찰.*사진 보기/,
    });
    await second.click();
    const sheetScreen = page.getByRole("dialog", { name: "결과지 사진" });
    await expect(sheetScreen.getByText("1쪽 2·3행")).toBeVisible();
    await expect(
      sheetScreen.getByRole("img", { name: "경매 결과지 1쪽 사진" }),
    ).toBeVisible();
    await page.goBack();
    await expect(sheetScreen).toHaveCount(0);
    await expect(second).toBeFocused();

    await page.getByRole("button", { name: "경매 결과 매칭" }).click();
    const matching = page.getByRole("dialog", { name: "경매 결과 매칭" });
    await matching.getByRole("button", { name: /^전표 #87/ }).click();
    const slipScreen = page.getByRole("dialog", { name: "전표 #87 사진" });
    await expect(
      slipScreen.getByRole("img", { name: "전표 #87 사진" }),
    ).toBeVisible();
    await slipScreen.getByRole("button", { name: "크게 보기" }).click();
    const area = page.getByRole("region", { name: "크게 본 사진" });
    const photo = area.getByRole("img", { name: "전표 #87 사진" });
    await expect(photo).toBeVisible();
    const first = (await photo.boundingBox())!.width;
    await page.touchscreen.tap(200, 300);
    await page.touchscreen.tap(200, 300);
    await expect
      .poll(async () => (await photo.boundingBox())!.width)
      .toBeCloseTo(first * 2, 0);
    await page.getByRole("button", { name: "처음 크기" }).click();
    await expect
      .poll(async () => (await photo.boundingBox())!.width)
      .toBe(first);
    await page.goBack();
    await expect(area).toHaveCount(0);
    await slipScreen.getByRole("button", { name: "경매 결과 매칭" }).click();

    await matching.getByRole("button", { name: "경매 결과 고르기" }).click();
    await matching.getByRole("checkbox", { name: /12-40/ }).check();
    await matching
      .getByRole("button", { name: "경매 26-10-07 사진 보기" })
      .click();
    await expect(sheetScreen.getByText("2쪽 1행")).toBeVisible();
    await expect(
      sheetScreen.getByRole("img", { name: "경매 결과지 2쪽 사진" }),
    ).toBeVisible();
    await sheetScreen.getByRole("button", { name: "경매 결과 매칭" }).click();

    await matching
      .getByRole("combobox", { name: "경매장" })
      .selectOption("고양");
    await expect(matching.getByText("다 품종")).toBeVisible();
  });
});
