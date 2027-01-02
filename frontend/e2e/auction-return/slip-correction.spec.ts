import {
  expect,
  test,
  type BrowserContext,
  type Page,
  type Request,
} from "@playwright/test";

const partner = {
  id: 7,
  name: "가온경매장",
  partnerType: "AUCTION_HOUSE",
  active: true,
};
const item = {
  genus: "가상속",
  unitPrice: 0,
  amount: 0,
  memo: null,
  allocations: [],
};
const auctionSlip = {
  id: 103,
  saleDate: "2026-03-16",
  salesType: "AUCTION",
  auctionShipmentId: 8,
  auctionMarket: partner.name,
  partner,
  totalAmount: 5092000,
  expectedPaymentDate: "2026-03-20",
  paidAmount: 0,
  remainingAmount: 0,
  paymentStatus: "정산 대기",
  salesStatus: "출하 완료",
  paymentMethod: null,
  memo: "오후 2시 상차",
  internalMemo: null as string | null,
  correctionCount: 0,
  availableActions: ["CORRECT"],
  items: [
    {
      ...item,
      id: 131,
      varietyId: 9,
      itemName: "하늘별",
      spec: "대",
      unit: 4,
      boxes: 65,
      quantity: 260,
    },
    {
      ...item,
      id: 132,
      varietyId: 9,
      itemName: "하늘별",
      spec: "상",
      unit: 4,
      boxes: 25,
      quantity: 100,
    },
    {
      ...item,
      id: 133,
      varietyId: 10,
      itemName: "은빛고래",
      spec: "2",
      unit: 10,
      boxes: 3,
      quantity: 30,
    },
  ],
};
const linked = (itemId: number, linkedQuantity: number) => ({
  itemId,
  linkedQuantity,
  quantityLock: null,
  varietyLock: "RESULT_LINKED",
  specLock: "RESULT_LINKED",
  removeLock: "RESULT_LINKED",
});
const free = (itemId: number) => ({
  itemId,
  linkedQuantity: 0,
  quantityLock: null,
  varietyLock: null,
  specLock: null,
  removeLock: null,
});
const auctionState = {
  correctionCount: 0,
  blockers: [] as string[],
  memoCorrectable: true,
  dateLock: "RESULT_LINKED",
  addLock: null,
  items: [linked(131, 260), linked(132, 92), free(133)],
};
const directSlip = {
  ...auctionSlip,
  id: 101,
  salesType: "DIRECT",
  auctionShipmentId: null,
  auctionMarket: null,
  partner: { ...partner, name: "가나난원", partnerType: "WHOLESALE" },
  salesStatus: "출고 완료",
  paymentStatus: "미입금",
  totalAmount: 161000,
  remainingAmount: 161000,
  items: [
    {
      ...item,
      id: 111,
      varietyId: 9,
      itemName: "하늘별",
      spec: "대",
      unit: null,
      boxes: null,
      quantity: 10,
      unitPrice: 2100,
      amount: 21000,
    },
    {
      ...item,
      id: 112,
      varietyId: 10,
      itemName: "은빛고래",
      spec: "2",
      unit: null,
      boxes: null,
      quantity: 20,
      unitPrice: 7000,
      amount: 140000,
    },
  ],
};
const directState = {
  ...auctionState,
  dateLock: null,
  addLock: "DIRECT_SALE",
  items: [111, 112].map((id) => ({ ...free(id), removeLock: "DIRECT_SALE" })),
};
type Slip = typeof auctionSlip | typeof directSlip;
type Reply = { status?: number; json: object };

/**
 * A completed slip whose correction endpoints answer with what the test gives. The fixture server
 * does not know its id, so the page reads it in the browser, where these routes answer.
 */
async function openSlip(
  page: Page,
  context: BrowserContext,
  current: () => Slip,
  replies: {
    state?: () => object;
    preview?: (request: Request) => Reply;
    save?: (request: Request) => Reply;
    history?: object[];
    photo?: boolean;
  } = {},
) {
  await context.addCookies([
    {
      name: "JSESSIONID",
      value: "isolated-ui-fixture",
      url: "http://127.0.0.1:13100",
    },
  ]);
  const id = current().id;
  const pageOf = (content: object[]) => ({
    data: {
      content,
      page: 0,
      size: 20,
      totalElements: content.length,
      totalPages: 1,
    },
  });
  await page.route("**/api/varieties?**", (route) =>
    route.fulfill({
      json: pageOf([
        { id: 9, name: "하늘별", genus: "가상속", active: true },
        { id: 10, name: "은빛고래", genus: "가상속", active: true },
        { id: 12, name: "달무리", genus: "가상속", active: true },
      ]),
    }),
  );
  await page.route("**/api/sales-slips/page?**", (route) =>
    route.fulfill({ json: pageOf([current()]) }),
  );
  await page.route(`**/api/sales-slips/${id}`, (route) =>
    route.fulfill({ json: { data: current() } }),
  );
  if (replies.photo) {
    const photo = {
      contentType: "image/svg+xml",
      contentBase64: Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="#eee9dd"/></svg>',
      ).toString("base64"),
    };
    await page.route(`**/api/sales-slips/${id}/source-photo**`, (route) =>
      route.fulfill({ json: { data: photo } }),
    );
  }
  await page.route(`**/api/sales-slips/${id}/correction`, (route) =>
    route.fulfill({ json: { data: replies.state?.() } }),
  );
  await page.route(`**/api/sales-slips/${id}/corrections/preview`, (route) =>
    route.fulfill(replies.preview!(route.request())),
  );
  await page.route(`**/api/sales-slips/${id}/corrections`, (route) =>
    route.fulfill(replies.save!(route.request())),
  );
  await page.route(`**/api/sales-slips/${id}/corrections?**`, (route) =>
    route.fulfill({ json: pageOf(replies.history ?? []) }),
  );
  await page.goto(`/sales/slips?slipId=${id}&panel=detail`);
  await expect(
    page.getByRole("heading", { name: current().partner.name }),
  ).toBeVisible();
}

const shot = (page: Page, name: string) =>
  process.env.SHOTS
    ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png` })
    : undefined;

test("an auction slip is corrected after its effects are shown", async ({
  page,
  context,
}) => {
  let current: Slip = auctionSlip;
  const saves: unknown[] = [];
  const change = {
    kind: "CHANGED",
    itemId: 132,
    itemName: "하늘별",
    spec: "상",
    field: "QUANTITY",
    before: "100",
    after: "112",
  };
  await openSlip(page, context, () => current, {
    photo: true,
    state: () => auctionState,
    preview: (request) => {
      const { items } = request.postDataJSON();
      if (items[1].quantity < 92)
        return {
          json: {
            data: {
              blockers: [],
              issues: [
                {
                  code: "QUANTITY_BELOW_LINKED",
                  itemIndex: 1,
                  itemId: 132,
                  lock: null,
                  minimumQuantity: 92,
                },
              ],
              changes: [change],
              effect: {},
            },
          },
        };
      return {
        json: {
          data: {
            blockers: [],
            issues: [],
            changes: [change],
            effect: {
              quantityBefore: 390,
              quantityAfter: 417,
              waiting: [
                {
                  itemId: 132,
                  itemName: "하늘별",
                  spec: "상",
                  before: 8,
                  after: 20,
                },
              ],
              amounts: [],
              totalAmountBefore: 5092000,
              totalAmountAfter: 5092000,
              receivableChange: null,
              expectedPaymentDateBefore: null,
              expectedPaymentDateAfter: null,
            },
          },
        },
      };
    },
    save: (request) => {
      saves.push(request.postDataJSON());
      current = { ...auctionSlip, correctionCount: 1 };
      return { json: { data: current } };
    },
    history: [
      {
        correctionNo: 1,
        correctedAt: "2026-03-22T14:10:00",
        correctedBy: "담당 가",
        reason: "결과표에 112개가 팔림",
        changes: [
          change,
          {
            kind: "ADDED",
            itemName: "달무리",
            spec: "1대",
            field: "QUANTITY",
            before: null,
            after: "15",
          },
        ],
      },
    ],
  });
  await page.getByRole("button", { name: "전표 정정" }).click();
  const dialog = page.getByRole("dialog", { name: "전표 정정" });
  const save = dialog.getByRole("button", { name: "정정 저장" });
  // Values that cannot be changed are text, not fields.
  await expect(dialog.getByLabel("출하일")).toHaveCount(0);
  await expect(dialog.getByLabel("하늘별 상 규격")).toHaveCount(0);
  await expect(
    dialog.getByText(/출하일과 연결된 품목의 품종·규격은/),
  ).toBeVisible();
  await expect(dialog.getByRole("button", { name: /빼기$/ })).toHaveCount(1);

  await dialog.getByLabel(/정정 사유/).fill("결과표에 112개가 팔림");
  await dialog.getByLabel("하늘별 상 수량").fill("90");
  await expect(
    dialog.getByText("하늘별 상: 92분이 이미 연결됐습니다."),
  ).toBeVisible();
  await expect(save).toBeDisabled();

  await dialog.getByLabel("하늘별 상 수량").fill("112");
  await dialog.getByRole("button", { name: "품목 추가" }).click();
  await expect(save).toBeDisabled();
  await dialog.getByLabel("새 품목 4 품종").fill("달무리");
  // The menu belongs right under its field, also inside a centred window.
  const field = (await dialog.getByLabel("새 품목 4 품종").boundingBox())!;
  const option = page.getByRole("option", { name: "달무리 / 가상속" });
  const menu = (await page.getByRole("listbox").boundingBox())!;
  expect(Math.abs(menu.x - field.x)).toBeLessThan(24);
  expect(
    Math.min(
      Math.abs(menu.y - (field.y + field.height)),
      Math.abs(field.y - (menu.y + menu.height)),
    ),
  ).toBeLessThan(30);
  await shot(page, "variety-menu");
  await option.click();
  await dialog.getByLabel("달무리 규격").fill("1대");
  await dialog.getByLabel("달무리 1대 수량").fill("15");
  const effects = dialog.getByRole("region", {
    name: "저장하면 이렇게 바뀝니다",
  });
  await expect(effects.getByText("하늘별 상 대기")).toBeVisible();
  await expect(
    effects.getByText(/그대로 \(낙찰 결과로 정해짐\)/),
  ).toBeVisible();
  await expect(save).toBeEnabled();
  await shot(page, "fix-auction");
  await save.click();
  await expect(dialog).toBeHidden();
  expect(saves).toHaveLength(1);
  expect(saves[0]).toMatchObject({
    reason: "결과표에 112개가 팔림",
    correction: {
      correctionCount: 0,
      saleDate: "2026-03-16",
      items: [
        { itemId: 131, quantity: 260 },
        { itemId: 132, quantity: 112 },
        { itemId: 133, quantity: 30 },
        { itemId: null, varietyId: 12, spec: "1대", quantity: 15 },
      ],
    },
  });
  expect(JSON.stringify(saves[0])).not.toContain("unitPrice");

  await page.getByRole("button", { name: /정정 이력/ }).click();
  await expect(page.getByText("26-03-22 14:10")).toBeVisible();
  await expect(page.getByText("15분 추가")).toBeVisible();
  await shot(page, "history");
});

test("a direct sale shows the new amount and what is owed on a tablet", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 800, height: 1100 });
  const saves: { correction: { items: object[] } }[] = [];
  await openSlip(page, context, () => directSlip, {
    state: () => directState,
    preview: () => ({
      json: {
        data: {
          blockers: [],
          issues: [],
          changes: [{ kind: "CHANGED", itemId: 111, field: "UNIT_PRICE" }],
          effect: {
            quantityBefore: 30,
            quantityAfter: 30,
            waiting: [],
            amounts: [
              { itemId: 111, before: 21000, after: 210000 },
              { itemId: 112, before: 140000, after: 140000 },
            ],
            totalAmountBefore: 161000,
            totalAmountAfter: 350000,
            receivableChange: 189000,
            expectedPaymentDateBefore: "2026-03-20",
            expectedPaymentDateAfter: "2026-03-20",
          },
        },
      },
    }),
    save: (request) => {
      saves.push(request.postDataJSON());
      return {
        status: 409,
        json: {
          error: {
            code: "SALES_SLIP_CORRECTION_STALE",
            message: "그 사이 전표가 정정되었습니다.",
            details: [],
          },
        },
      };
    },
  });
  const more = page.getByRole("button", { name: "상세 작업 더보기" });
  await more.click();
  await page.getByRole("button", { name: "전표 정정" }).click();
  const dialog = page.getByRole("dialog", { name: "전표 정정" });
  await expect(dialog.getByRole("button", { name: "품목 추가" })).toHaveCount(
    0,
  );
  await expect(dialog.getByLabel("하늘별 대 상자")).toHaveCount(0);
  await dialog.getByLabel("하늘별 대 단가").fill("21000");
  await dialog.getByLabel(/정정 사유/).fill("0을 하나 빠뜨림");
  await expect(dialog.getByText("189,000원 늘어남")).toBeVisible();
  await expect(dialog.getByText("입금 예정일")).toHaveCount(0);
  await shot(page, "fix-direct");
  await dialog.getByRole("button", { name: "정정 저장" }).click();
  // Someone else was first: the reasons take the form's place instead of saving over them.
  await expect(page.getByText("다른 사람이 먼저 바꿈")).toBeVisible();
  expect(saves[0].correction.items[0]).toMatchObject({ unitPrice: 21000 });
  await shot(page, "stale-direct");
  // By key: the badge of the Next.js dev server lies over this corner of the sheet.
  await page.getByRole("button", { name: "새로고침" }).press("Enter");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(more).toBeFocused();
});

test("a slip whose values are blocked still has its memos corrected", async ({
  page,
  context,
}) => {
  const saves: object[] = [];
  await openSlip(page, context, () => directSlip, {
    state: () => ({
      ...directState,
      blockers: ["PAYMENT_ALLOCATED", "COMMERCIAL_CHANGE_ACTIVE"],
      items: [],
    }),
    preview: () => ({
      json: {
        data: {
          blockers: [],
          issues: [],
          changes: [
            {
              kind: "CHANGED",
              itemId: 111,
              itemName: "하늘별",
              spec: "대",
              field: "ITEM_MEMO",
              before: null,
              after: "꽃대 짧음",
            },
          ],
          effect: null,
        },
      },
    }),
    save: (request) => {
      saves.push(request.postDataJSON());
      return { json: { data: directSlip } };
    },
  });
  await page.getByRole("button", { name: "전표 정정" }).click();
  const dialog = page.getByRole("dialog", { name: "전표 정정" });
  const blocked = dialog.getByRole("region", { name: "고칠 수 없는 값" });
  await expect(blocked.getByText("입금이 연결됨")).toBeVisible();
  await expect(blocked.getByText("가격 조정·반품이 있음")).toBeVisible();
  await expect(dialog.getByLabel("판매일")).toHaveCount(0);
  await expect(dialog.getByLabel("하늘별 대 수량")).toHaveCount(0);
  await dialog.getByLabel("하늘별 대 메모").fill("꽃대 짧음");
  await expect(
    dialog.getByText("하늘별 대 메모", { exact: true }),
  ).toBeVisible();
  await dialog.getByLabel(/정정 사유/).fill("메모 누락");
  await shot(page, "memo-only");
  await dialog.getByRole("button", { name: "정정 저장" }).click();
  await expect(dialog).toBeHidden();
  expect(saves[0]).toMatchObject({
    correction: {
      memo: "오후 2시 상차",
      items: [
        { itemId: 111, memo: "꽃대 짧음" },
        { itemId: 112, memo: null },
      ],
    },
  });
  await expect(page.getByRole("button", { name: "전표 정정" })).toBeFocused();
});

test("the internal memo alone is saved without a reason", async ({
  page,
  context,
}) => {
  let current: Slip = auctionSlip;
  await openSlip(page, context, () => current, { state: () => auctionState });
  await page.route("**/api/sales-slips/103/internal-memo", (route) => {
    current = { ...auctionSlip, ...route.request().postDataJSON() };
    return route.fulfill({ json: { data: current } });
  });
  // Nothing written: no line, and the way to write it is the correction.
  await expect(page.getByText("내부 메모", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "메모 설명" }).click();
  await expect(page.getByText("인쇄물에 함께 나옵니다.")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "전표 정정" }).click();
  const dialog = page.getByRole("dialog", { name: "전표 정정" });
  await dialog
    .getByRole("textbox", { name: "내부 메모" })
    .fill("서류와 다르게 입력함");
  await dialog.getByRole("button", { name: "정정 저장" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("서류와 다르게 입력함")).toBeVisible();
  await shot(page, "memos");
});

test("phones show the memos but do not correct", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openSlip(page, context, () => ({
    ...auctionSlip,
    internalMemo: "서류와 다르게 입력함",
  }));
  await expect(page.getByRole("button", { name: "전표 정정" })).toBeHidden();
  await expect(
    page.getByText("전표 정정은 PC·태블릿에서 할 수 있습니다."),
  ).toBeVisible();
  await expect(page.getByText("서류와 다르게 입력함")).toBeVisible();
  await shot(page, "phone-detail");
});
