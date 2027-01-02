import http from "node:http";
import type { AddressInfo } from "node:net";
import { test, expect, type Locator, type Page } from "@playwright/test";
import { openPhoneItem } from "./slip-form";

type Progress = {
  stage: string;
  steps: object[];
  activity?: object;
};
type Reading = {
  requestId: string;
  photoIds: string[];
  progress: (progress: Progress) => void;
  answer: (results: object[]) => void;
};

/** Stands in for the AI endpoints, so a test decides when each reading moves on. */
class FakeReader {
  readings: Reading[] = [];
  cancelled: string[] = [];
  private streams = new Map<string, http.ServerResponse>();
  private waiting = new Map<string, Progress>();
  private server = http.createServer(async (req, res) => {
    const url = new URL(req.url!, "http://fixture");
    const chunks: Buffer[] = [];
    for await (const part of req) chunks.push(part as Buffer);
    const send = (data: unknown, status = 200) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ data }));
    };
    const events = url.pathname.match(/requests\/([^/]+)\/events$/);
    if (events) {
      res.writeHead(200, { "Content-Type": "text/event-stream" });
      res.flushHeaders();
      this.streams.set(events[1], res);
      const pending = this.waiting.get(events[1]);
      if (pending) this.push(events[1], pending);
      return;
    }
    const cancel = url.pathname.match(/requests\/([^/]+)\/cancel$/);
    if (cancel) {
      this.cancelled.push(cancel[1]);
      return send(null);
    }
    if (url.pathname.endsWith("/extract")) {
      const body = Buffer.concat(chunks).toString("latin1");
      const photoIds = [...body.matchAll(/"photoId":"([^"]+)"/g)].map(
        (match) => match[1],
      );
      const requestId = String(req.headers["x-ai-request-id"]);
      this.readings.push({
        requestId,
        photoIds,
        progress: (progress) => {
          const event = { requestId, photoIds, ...progress };
          this.waiting.set(requestId, event);
          this.push(requestId, event);
        },
        answer: (results) =>
          send({
            requestId,
            photos: photoIds.map((photoId, index) => ({
              photoId,
              result: results[index] ?? null,
            })),
          }),
      });
      return;
    }
    if (url.pathname.endsWith("/sessions")) return send({ sessionId: "s1" });
    return send(null);
  });

  private push(requestId: string, progress: Progress) {
    this.streams
      .get(requestId)
      ?.write(`event: progress\ndata: ${JSON.stringify(progress)}\n\n`);
  }

  async start(page: Page) {
    await new Promise<void>((resolve) =>
      this.server.listen(0, "127.0.0.1", resolve),
    );
    const { port } = this.server.address() as AddressInfo;
    await page.route("**/api/ai/slips/**", (route) => {
      const url = new URL(route.request().url());
      return route.continue({
        url: `http://127.0.0.1:${port}${url.pathname}`,
      });
    });
  }
  async next(count: number) {
    await expect.poll(() => this.readings.length).toBe(count);
    return this.readings[count - 1];
  }
  stop() {
    for (const stream of this.streams.values()) stream.end();
    this.server.closeAllConnections();
    this.server.close();
  }
}

const reader: { current: FakeReader } = { current: new FakeReader() };

const row = (over: object = {}) => ({
  itemName: "미니퍼플",
  genus: "팔레놉시스",
  varietyId: 9,
  spec: "A",
  unit: 10,
  boxes: 2,
  quantity: 20,
  unitPrice: 5000,
  calculatedAmount: 100000,
  ...over,
});
const slip = (over: object = {}) => ({
  salesType: "DIRECT",
  saleDate: "2026-10-01",
  partnerId: 7,
  partnerName: "수납 테스트 거래처",
  confidence: 92,
  attempts: 1,
  items: [row()],
  reviewFields: [],
  sharedQuantities: [],
  corrections: [],
  warnings: [],
  ...over,
});

const shot = (page: Page, name: string) =>
  process.env.SHOTS
    ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png` })
    : undefined;

const quantityOf = (scope: Page | Locator) =>
  scope.getByRole("spinbutton", { name: "수량", exact: true });

/** Values are already filled in, so the person is asked first. */
async function readAgain(page: Page) {
  await page.getByRole("button", { name: "다시 읽어 입력" }).click();
  await page.getByRole("button", { name: "다시 읽기", exact: true }).click();
}

const picture = (page: Page, type: string) =>
  page.evaluate((mime) => {
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 900;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#f4f1e8";
    context.fillRect(0, 0, 600, 900);
    context.fillStyle = "#333";
    for (let y = 60; y < 880; y += 60) context.fillRect(40, y, 520, 3);
    return canvas.toDataURL(mime).split(",")[1];
  }, type);

/** Opens the registration screen with one photo that holds the given number of documents. */
async function openWithPhoto(page: Page, documents: number) {
  await page.goto("/sales/slips");
  const webp = Buffer.from(await picture(page, "image/webp"), "base64");
  await page.route("**/api/sales-slips/image-previews**", async (route) => {
    if (route.request().method() === "DELETE")
      return route.fulfill({ json: { data: null } });
    await route.fulfill({
      json: {
        data: {
          id: "p1",
          clockwiseDegrees: 0,
          images: Array.from({ length: documents }, (_, index) => ({
            id: `d${index}`,
            kind: "DOCUMENT_COMPACTED",
            documentForm: "UNKNOWN",
            sourceRegion: {
              x: 0.05,
              y: index / documents,
              width: 0.9,
              height: 0.9 / documents,
            },
          })),
        },
      },
    });
  });
  await page.route("**/api/sales-slips/image-previews/p1**", (route) =>
    route.fulfill({ json: { data: null } }),
  );
  await page.route("**/api/sales-slips/image-previews/p1/images/**", (route) =>
    route.fulfill({ contentType: "image/webp", body: webp }),
  );
  await page.getByRole("button", { name: "전표 작성", exact: true }).click();
  await page.getByRole("button", { name: /사진으로 등록/ }).click();
  await page.getByLabel("전표 사진 추가", { exact: true }).setInputFiles({
    name: "slip.png",
    mimeType: "image/png",
    buffer: Buffer.from(await picture(page, "image/png"), "base64"),
  });
  const automatic = page.getByRole("button", {
    name: "자동 입력",
    exact: true,
  });
  await expect(automatic).toBeEnabled();
  await automatic.click();
}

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
          content: [
            { id: 9, name: "미니퍼플", genus: "팔레놉시스", active: true },
            { id: 10, name: "파이어버드", genus: "덴드로비움", active: true },
          ],
          page: 0,
          size: 20,
          totalElements: 2,
          totalPages: 1,
        },
      },
    }),
  );
  reader.current = new FakeReader();
  await reader.current.start(page);
});
test.afterEach(() => reader.current.stop());

test("shows real reading steps and lets finished documents be looked at first", async ({
  page,
}) => {
  await openWithPhoto(page, 6);
  const dialog = page.getByRole("dialog", { name: "사진으로 등록" });
  const first = await reader.current.next(1);
  expect(first.photoIds).toHaveLength(5);
  const steps: object[] = [
    {
      sequence: 1,
      kind: "READING_STARTED",
      at: "2026-10-08T00:00:01Z",
      photoIds: first.photoIds,
    },
    {
      sequence: 2,
      kind: "LOOKUP_DONE",
      at: "2026-10-08T00:00:05Z",
      photoIds: [],
      lookup: { tool: "search_varieties", query: "미니", results: 3 },
    },
    {
      sequence: 3,
      kind: "FIRST_READ_DONE",
      at: "2026-10-08T00:00:20Z",
      photoIds: first.photoIds,
    },
    {
      sequence: 4,
      kind: "REREAD_STARTED",
      at: "2026-10-08T00:00:21Z",
      photoIds: [first.photoIds[1]],
    },
  ];
  first.progress({
    stage: "READING",
    steps,
    activity: {
      searching: false,
      calls: 1,
      latestLookup: { tool: "search_varieties", query: "미니", results: 3 },
    },
  });
  // It stands where the button was, so nothing below moves.
  const work = dialog.getByRole("button", { name: /^흐린 전표 다시 읽는 중/ });
  await expect(work).toContainText("0/6 완료");
  await expect(
    dialog.getByRole("button", { name: "자동 입력", exact: true }),
  ).toHaveCount(0);
  const bar = async () =>
    (await dialog
      .getByRole("navigation", { name: "등록할 전표 사진" })
      .boundingBox())!.y;
  const top = await bar();
  await shot(page, "progress");
  await work.click();
  const history = page.getByRole("dialog", { name: "작업 내역" });
  await expect(history.getByText("1/2번째 묶음")).toBeVisible();
  await expect(
    history.getByText('이름 검색 1회 · 최근 품종 "미니" 후보 3개'),
  ).toBeVisible();
  await expect(history.getByText("큰 사진으로 다시 읽는 중")).toHaveCount(1);
  await expect(history.getByText("전표 5개 첫 판독 완료")).toBeVisible();
  await shot(page, "progress-open");

  first.answer(Array.from({ length: 5 }, () => slip()));
  const second = await reader.current.next(2);
  expect(second.photoIds).toHaveLength(1);
  await expect(dialog.getByRole("button", { name: /5\/6 완료/ })).toBeVisible();
  await expect(history.getByText("2/2번째 묶음")).toBeVisible();
  await expect(history.getByText("전표 5개 입력 완료")).toBeVisible();
  await history.getByRole("button", { name: "slip_06.webp" }).click();
  await expect(
    dialog
      .getByRole("region", { name: "선택한 전표 사진" })
      .getByText("slip_06.webp"),
  ).toBeVisible();
  // Closes the history only, without asking to drop the photos.
  await page.keyboard.press("Escape");
  await expect(history).toBeHidden();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(1);

  // Finished documents can be read, but not changed until the whole reading ends.
  await dialog
    .getByRole("navigation", { name: "등록할 전표 사진" })
    .getByRole("button")
    .nth(1)
    .click();
  await expect(quantityOf(dialog)).toHaveValue("20");
  await expect(quantityOf(dialog)).not.toBeEditable();

  second.answer([slip()]);
  await expect(dialog.getByRole("button", { name: "읽기 중지" })).toHaveCount(
    0,
  );
  await expect(quantityOf(dialog)).toBeEditable();
  await expect(
    dialog.getByRole("button", { name: "자동 입력", exact: true }),
  ).toBeVisible();
  expect(await bar()).toBe(top);
});

test("keeps typed values through a new crop and reads only one document again", async ({
  page,
}) => {
  await openWithPhoto(page, 2);
  const dialog = page.getByRole("dialog", { name: "사진으로 등록" });
  (await reader.current.next(1)).answer([slip(), slip()]);
  const documents = dialog
    .getByRole("navigation", { name: "등록할 전표 사진" })
    .getByRole("button");
  await documents.nth(1).click();
  const quantity = quantityOf(dialog);
  await expect(quantity).toBeEditable();
  await quantity.fill("35");

  await dialog.getByRole("button", { name: "전표 영역 수정" }).click();
  const editor = page.getByRole("dialog", { name: "전표 영역 수정" });
  await editor.getByLabel("너비").fill("80");
  // What was changed is not dropped without asking.
  await editor.getByRole("button", { name: "취소" }).click();
  await page.getByRole("button", { name: "계속 작성" }).click();
  await expect(editor.getByLabel("너비")).toHaveValue("80");
  await editor.getByRole("button", { name: "수정 적용" }).click();
  await expect(
    dialog.getByText("사진 영역이 변경되었습니다.", { exact: false }),
  ).toBeVisible();
  await expect(quantity).toHaveValue("35");
  expect(reader.current.readings).toHaveLength(1);

  await readAgain(page);
  const again = await reader.current.next(2);
  expect(again.photoIds).toHaveLength(1);
  await expect(quantity).not.toBeEditable();
  // The neighbour stays editable, but a second reading cannot start.
  await documents.nth(2).click();
  await expect(quantity).toBeEditable();
  await quantity.fill("21");
  await expect(
    dialog.getByRole("button", { name: "다시 읽어 입력" }),
  ).toBeDisabled();

  await documents.nth(1).click();
  again.answer([slip({ items: [row({ quantity: 24, unit: 12 })] })]);
  await expect(quantity).toBeEditable();
  await expect(quantity).toHaveValue("35");
  await expect(dialog.getByText("수량 다시 읽은 값")).toBeVisible();
  await dialog.getByRole("button", { name: "다시 읽은 값 사용" }).click();
  await expect(quantity).toHaveValue("24");
  await documents.nth(2).click();
  await expect(quantity).toHaveValue("21");
});

test("keeps the values when reading again is stopped or fails", async ({
  page,
}) => {
  await openWithPhoto(page, 1);
  const dialog = page.getByRole("dialog", { name: "사진으로 등록" });
  (await reader.current.next(1)).answer([slip()]);
  await dialog
    .getByRole("navigation", { name: "등록할 전표 사진" })
    .getByRole("button")
    .nth(1)
    .click();
  const quantity = quantityOf(dialog);
  await quantity.fill("35");
  await readAgain(page);
  const stopped = await reader.current.next(2);
  await dialog.getByRole("button", { name: "읽기 중지" }).click();
  await expect(quantity).toBeEditable();
  await expect(quantity).toHaveValue("35");
  expect(reader.current.cancelled).toEqual([stopped.requestId]);

  await readAgain(page);
  (await reader.current.next(3)).answer([]);
  await expect(
    dialog.getByText("사진 내용을 읽지 못했습니다.", { exact: false }),
  ).toBeVisible();
  await expect(quantity).toBeEditable();
  await expect(quantity).toHaveValue("35");
});

test("settles a shared total and an unlinked name on purpose", async ({
  page,
}) => {
  await openWithPhoto(page, 1);
  const dialog = page.getByRole("dialog", { name: "사진으로 등록" });
  const shared = (itemIndex: number) => ({
    itemIndex,
    field: "QUANTITY",
    cause: "SHARED",
    reason: "함께 적힌 수량을 나눴습니다",
  });
  (await reader.current.next(1)).answer([
    slip({
      items: [
        row({ quantity: 8, unit: null, boxes: null, calculatedAmount: 40000 }),
        row({
          itemName: "파이어버그",
          varietyId: null,
          quantity: 7,
          unit: null,
          boxes: null,
          calculatedAmount: 35000,
          varietyCandidates: [
            {
              id: 10,
              name: "파이어버드",
              genus: "덴드로비움",
              match: "SIMILAR",
            },
          ],
        }),
      ],
      sharedQuantities: [{ quantity: 15, itemIndexes: [0, 1] }],
      reviewFields: [
        shared(0),
        shared(1),
        {
          itemIndex: 1,
          field: "ITEM_NAME",
          cause: "MISSING",
          reason: "품종 연결 확인 필요",
        },
      ],
      corrections: [
        {
          itemIndex: 0,
          field: "QUANTITY",
          rawValue: null,
          rule: "SHARED",
          basis: "총 15개를 2개 품목에 배분",
        },
      ],
    }),
  ]);
  const documents = dialog
    .getByRole("navigation", { name: "등록할 전표 사진" })
    .getByRole("button");
  await documents.nth(1).click();
  // One total and one name: two things to look at, not three marked fields.
  await expect(documents.nth(1)).toContainText("확인 2건");
  await dialog.getByText("서버가 채우거나 바꾼 값 1건").click();
  await expect(
    dialog.getByText("사진 빈칸 → 8 · 총 15개를 2개 품목에 배분", {
      exact: false,
    }),
  ).toBeVisible();

  const quantities = quantityOf(dialog);
  await quantities.nth(0).fill("9");
  await expect(
    dialog.getByText("함께 적힌 총수량 15개 · 나눈 수량 합 16개").first(),
  ).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: "배분 확인" }).first(),
  ).toBeDisabled();
  await quantities.nth(1).fill("6");
  const confirm = dialog.getByRole("button", { name: "배분 확인" });
  if (await confirm.count()) await confirm.first().click();
  await expect(confirm).toHaveCount(0);

  await dialog
    .getByRole("rowgroup", { name: /^파이어버그/ })
    .getByRole("combobox", { name: /^품종명 \/ 속/ })
    .click();
  const menu = page.getByRole("listbox");
  const similar = menu.getByRole("group", { name: "사진과 비슷한 이름" });
  await expect(similar.getByRole("option")).toHaveText([
    "파이어버드 / 덴드로비움",
  ]);
  // It is not listed a second time among the others.
  await expect(menu.getByRole("option")).toHaveCount(2);
  await shot(page, "variety-suggestions");
  await similar.getByRole("option").click();
  await expect(documents.nth(1)).toContainText("저장 대기");
});

test("a partner that is not registered is chosen from close names or registered on the spot", async ({
  page,
}) => {
  const created: { name: string; partnerType: string }[] = [];
  const close = { id: 71, name: "푸른난원", active: true };
  const registered = { id: 72, name: "푸른농원", active: true };
  await page.route("**/api/business-partners/options?**", (route) => {
    const keyword = new URL(route.request().url()).searchParams.get("keyword")!;
    const content = [
      { id: 7, name: "가온화훼", active: true },
      close,
      ...(created.length ? [registered] : []),
    ].filter((partner) => partner.name.includes(keyword));
    return route.fulfill({
      json: {
        data: {
          content,
          page: 0,
          size: 10,
          totalElements: content.length,
          totalPages: 1,
        },
      },
    });
  });
  await page.route(/\/api\/business-partners\/7[12]\/option$/, (route) =>
    route.fulfill({
      json: {
        data: route.request().url().includes("/72/") ? registered : close,
      },
    }),
  );
  await page.route("**/api/business-partners", (route) => {
    created.push(route.request().postDataJSON());
    return route.fulfill({
      status: 201,
      json: { data: { ...registered, partnerType: "RETAIL" } },
    });
  });
  let saved = 0;
  page.on("request", (request) => {
    if (
      request.method() === "POST" &&
      new URL(request.url()).pathname === "/api/sales-slips"
    )
      saved++;
  });

  await openWithPhoto(page, 2);
  const unlinked = slip({
    partnerId: null,
    partnerName: "푸른농원",
    rawPartnerName: "푸른농원",
    partnerCandidates: [{ ...close, match: "SIMILAR" }],
    reviewFields: [
      { field: "PARTNER", cause: "MISSING", reason: "거래처 직접 선택 필요" },
    ],
  });
  (await reader.current.next(1)).answer([unlinked, unlinked]);
  const dialog = page.getByRole("dialog", { name: "사진으로 등록" });
  const photos = dialog
    .getByRole("navigation", { name: "등록할 전표 사진" })
    .getByRole("button");
  // Until a partner is chosen it goes by the name on the photo.
  await expect(photos.nth(1)).toContainText("푸른농원");
  await photos.nth(1).click();
  const partner = dialog.getByRole("combobox", {
    name: "거래처",
    exact: true,
  });
  await expect(dialog.getByText("사진에는 “푸른농원”")).toBeVisible();

  const menu = page.getByRole("listbox");
  await partner.click();
  await expect(
    menu.getByRole("group", { name: "사진과 비슷한 이름" }).getByRole("option"),
  ).toHaveText(["푸른난원"]);
  await expect(menu.getByRole("option")).toHaveText([
    "푸른난원",
    "가온화훼",
    "+ “푸른농원” 새로 등록",
  ]);
  await shot(page, "partner-suggestions");

  // A registered name is not offered again; another one is.
  await partner.fill("푸른 난원");
  await expect(menu.getByText("새로 등록")).toHaveCount(0);
  await partner.fill("새벽원예");
  await expect(menu.getByRole("option")).toHaveText(["+ “새벽원예” 새로 등록"]);
  await partner.fill("");
  await menu.getByRole("option", { name: "+ “푸른농원” 새로 등록" }).click();

  const register = page.getByRole("dialog", { name: "새 거래처 등록" });
  await expect(register.getByLabel("거래처명")).toHaveValue("푸른농원");
  await shot(page, "partner-register");
  await register.getByRole("radio", { name: "소매" }).check();
  await register.getByLabel("거래처명").press("Enter");
  await expect(register).toHaveCount(0);
  await expect(
    dialog.locator("form").getByText("푸른농원", { exact: true }),
  ).toBeVisible();
  expect(created).toMatchObject([{ name: "푸른농원", partnerType: "RETAIL" }]);
  // Registering must not send the slip around the window.
  expect(saved).toBe(0);

  // The next slip of the same partner finds it instead of offering a second one.
  await photos.last().click();
  await partner.click();
  await expect(
    menu.getByRole("group", { name: "사진과 비슷한 이름" }).getByRole("option"),
  ).toHaveText(["푸른농원", "푸른난원"]);
  await expect(menu.getByText("새로 등록")).toHaveCount(0);
  await shot(page, "partner-second-slip");
  await menu.getByRole("option", { name: "푸른농원" }).click();
  await expect(
    dialog.locator("form").getByText("푸른농원", { exact: true }),
  ).toBeVisible();
});

test("everything to look at is listed beside the photo and settled there", async ({
  page,
}) => {
  await openWithPhoto(page, 1);
  const dialog = page.getByRole("dialog", { name: "사진으로 등록" });
  const mark = (field: string, cause: string, reason: string) => ({
    itemIndex: 0,
    field,
    cause,
    reason,
  });
  (await reader.current.next(1)).answer([
    slip({
      items: [row({ unit: 20, boxes: 4, quantity: 80, spec: null })],
      reviewFields: [
        { ...mark("SALES_TYPE", "UNCLEAR", "가격 칸이 잘림"), itemIndex: null },
        mark("BOXES", "OVERWRITTEN", "상자 수 덧쓰기"),
        mark("QUANTITY", "OVERWRITTEN", "수량 덧쓰기"),
        mark("GRADE", "UNCLEAR", "등급 흐림"),
      ],
    }),
  ]);
  const document = dialog
    .getByRole("navigation", { name: "등록할 전표 사진" })
    .getByRole("button")
    .nth(1);
  await document.click();
  await expect(document).toContainText("확인 4건");
  const list = dialog.getByRole("list", { name: "확인할 항목" });
  const lines = list.getByRole("listitem");
  await expect(lines).toHaveCount(4);
  await expect(lines.nth(0)).toContainText("판매 유형 일반 판매");
  await expect(lines.nth(0)).toContainText("가격 칸이 잘림");
  await shot(page, "review-list");

  // Pressing a line goes to its field without settling it.
  const boxes = dialog.getByRole("spinbutton", { name: "상자 수" });
  const boxesLine = list.getByRole("listitem", { name: "상자 수 4" });
  await boxesLine.getByRole("button", { name: /덧쓰기/ }).click();
  await expect(boxes).toBeFocused();
  await expect(boxes).toBeInViewport();
  await expect(boxesLine).toHaveAttribute("data-active", "");
  // The photo stays beside it.
  await expect(
    dialog.getByRole("img", { name: "잘라낸 전표 사진" }),
  ).toBeInViewport();
  await shot(page, "review-field");
  await expect(document).toContainText("확인 4건");

  // Reaching a field in the form shows its line, and still settles nothing.
  await page.keyboard.press("Tab");
  await expect(quantityOf(dialog)).toBeFocused();
  await expect(list.getByRole("listitem", { name: "수량 80" })).toHaveAttribute(
    "data-active",
    "",
  );
  await expect(document).toContainText("확인 4건");

  // Settling one goes on to the next, by keyboard too.
  await boxesLine.getByRole("button", { name: "확인", exact: true }).click();
  await expect(document).toContainText("확인 3건");
  await expect(
    list
      .getByRole("listitem", { name: "수량 80" })
      .getByRole("button", { name: "확인", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(document).toContainText("확인 2건");

  // Another value settles it as well.
  await dialog.getByRole("textbox", { name: "등급" }).fill("A");
  await expect(document).toContainText("확인 1건");
  await list.getByRole("button", { name: "확인", exact: true }).click();
  await expect(document).toContainText("저장 대기");
  await expect(list).toHaveCount(0);
});

test("the photo beside the slip gets wider and keeps its width", async ({
  page,
}) => {
  await openWithPhoto(page, 2);
  const dialog = page.getByRole("dialog", { name: "사진으로 등록" });
  (await reader.current.next(1)).answer([slip(), slip()]);
  const documents = dialog
    .getByRole("navigation", { name: "등록할 전표 사진" })
    .getByRole("button");
  await documents.nth(1).click();
  await expect(quantityOf(dialog)).toBeEditable();
  const photo = dialog.getByRole("img", { name: "잘라낸 전표 사진" });
  const width = async () => (await photo.boundingBox())!.width;
  const first = await width();
  const handle = dialog.getByRole("separator", {
    name: "사진과 입력 너비 조절",
  });
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + 4, box.y + 200);
  await page.mouse.down();
  await page.mouse.move(box.x + 64, box.y + 200, { steps: 5 });
  await page.mouse.up();
  const wider = await width();
  expect(Math.abs(wider - first - 60)).toBeLessThan(3);

  // The same for the next slip, and after the window was closed.
  await documents.nth(2).click();
  expect(Math.abs((await width()) - wider)).toBeLessThan(1);
  await handle.press("ArrowLeft");
  expect(await width()).toBeLessThan(wider);
  await handle.dblclick();
  expect(Math.abs((await width()) - first)).toBeLessThan(1);

  // The original is one press away, with its slips numbered.
  await dialog.getByRole("button", { name: "원본", exact: true }).click();
  await expect(
    dialog.getByRole("img", { name: "전표 사진 원본" }),
  ).toBeVisible();
  await expect(photo).toHaveCount(0);
});

test("several slips are told apart by partner, and a saved one leaves the rest open", async ({
  page,
}) => {
  await page.route(/\/api\/business-partners\/[78]\/option$/, (route) => {
    const second = route.request().url().includes("/8/");
    return route.fulfill({
      json: {
        data: {
          id: second ? 8 : 7,
          name: second ? "들꽃마을" : "한빛화원",
          active: true,
        },
      },
    });
  });
  await page.route("**/api/sales-slips", (route) =>
    route.request().method() === "POST"
      ? route.fulfill({
          status: 201,
          json: { data: { id: 31, salesType: "DIRECT" } },
        })
      : route.fallback(),
  );
  await openWithPhoto(page, 2);
  const dialog = page.getByRole("dialog", { name: "사진으로 등록" });
  const documents = dialog
    .getByRole("navigation", { name: "등록할 전표 사진" })
    .getByRole("button");
  const reading = await reader.current.next(1);
  await expect(documents.nth(1)).toContainText("전표 1");
  reading.answer([slip(), slip({ partnerId: 8 })]);
  await expect(documents.nth(1)).toContainText("한빛화원");
  await expect(documents.nth(2)).toContainText("들꽃마을");

  await documents.nth(1).click();
  await dialog.getByRole("button", { name: "전표 저장", exact: true }).click();
  await expect(dialog.getByText("전표 #31 저장 완료")).toBeVisible();
  await expect(documents.nth(1)).toContainText("저장 완료");
  await expect(
    dialog.getByRole("button", { name: "전표 저장", exact: true }),
  ).toHaveCount(0);
  await expect(dialog.getByText("저장 완료 1건")).toBeVisible();
  await documents.nth(2).click();
  await expect(quantityOf(dialog)).toBeEditable();
});

test("phone: reads one document again without a second stop button", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openWithPhoto(page, 1);
  const first = await reader.current.next(1);
  await expect(page.getByRole("button", { name: /중지$/ })).toHaveCount(1);
  first.answer([slip()]);
  await page
    .getByRole("list", { name: "등록할 전표 사진" })
    .getByRole("button")
    .nth(1)
    .click();
  const sheet = await openPhoneItem(page);
  const quantity = quantityOf(sheet);
  await expect(quantity).toBeEditable();
  await quantity.fill("35");
  await sheet.getByRole("button", { name: /닫기$/ }).click();
  await readAgain(page);
  const again = await reader.current.next(2);
  await expect(page.getByRole("button", { name: "읽기 중지" })).toBeVisible();
  again.answer([slip({ items: [row({ quantity: 24 })] })]);
  // The row says what to look at; its sheet has the buttons.
  await expect(page.locator('button[data-sales-item-index="0"]')).toContainText(
    "다시 읽은 값",
  );
  await openPhoneItem(page);
  await expect(quantity).toHaveValue("35");
  await shot(page, "review-phone");
  await page.getByRole("button", { name: "입력한 값 유지" }).click();
  await expect(page.getByText("수량 다시 읽은 값")).toHaveCount(0);
  await expect(quantity).toHaveValue("35");
});
