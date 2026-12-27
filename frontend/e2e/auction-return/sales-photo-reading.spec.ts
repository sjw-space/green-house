import http from "node:http";
import type { AddressInfo } from "node:net";
import { test, expect, type Locator, type Page } from "@playwright/test";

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
  await expect(dialog.getByText("흐린 전표 다시 읽는 중")).toBeVisible();
  await expect(
    dialog.getByText("6개 중 0개 입력 완료 · 1/2번째 묶음"),
  ).toBeVisible();
  await expect(
    dialog.getByText('이름 검색 1회 · 최근 품종 "미니" 후보 3개'),
  ).toBeVisible();
  await expect(dialog.getByText("큰 사진으로 다시 읽는 중")).toHaveCount(1);
  await dialog.getByText("작업 내역 4건").click();
  await expect(dialog.getByText("전표 5개 첫 판독 완료")).toBeVisible();

  first.answer(Array.from({ length: 5 }, () => slip()));
  const second = await reader.current.next(2);
  expect(second.photoIds).toHaveLength(1);
  await expect(
    dialog.getByText("6개 중 5개 입력 완료 · 2/2번째 묶음"),
  ).toBeVisible();
  await expect(dialog.getByText("전표 5개 입력 완료")).toBeVisible();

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
  await expect(documents.nth(1)).toContainText("확인 필요 2건");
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

  // The floating photo can be dragged off whatever it covers.
  const preview = page.locator("[data-floating-document]");
  if (await preview.isVisible()) {
    const box = (await preview.boundingBox())!;
    await page.mouse.move(box.x + 100, box.y + 100);
    await page.mouse.down();
    await page.mouse.move(box.x + 900, box.y - 600, { steps: 8 });
    await page.mouse.up();
  }
  await dialog.getByRole("button", { name: "파이어버드 / 덴드로비움" }).click();
  await expect(documents.nth(1)).toContainText("저장 대기");
});

test("resizes the floating preview from its corner and keeps the size", async ({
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
  const preview = page.locator("[data-floating-document]");
  const show = async () => {
    await preview.evaluate((element) => {
      const root = element.parentElement!.firstElementChild!;
      root.scrollTop = root.scrollHeight;
    });
    await expect(preview).toBeVisible();
  };
  await show();
  const before = (await preview.boundingBox())!;
  expect(Math.round(before.width)).toBe(352);

  // The preview starts at the bottom left, so there is room up and to the right.
  await page.mouse.move(before.x + before.width - 1, before.y + 1);
  await page.mouse.down();
  await page.mouse.move(before.x + before.width + 59, before.y - 59, {
    steps: 5,
  });
  await page.mouse.up();
  const wider = (await preview.boundingBox())!;
  expect(wider.width).toBeGreaterThan(before.width + 30);
  // The photo is square, so the frame around it grows by the same amount both ways.
  expect(
    Math.abs(wider.width - before.width - (wider.height - before.height)),
  ).toBeLessThan(3);

  await page
    .getByRole("button", { name: "미리보기 크기 조절, 방향키로 조절" })
    .press("ArrowLeft");
  const narrower = (await preview.boundingBox())!;
  expect(narrower.width).toBeLessThan(wider.width);

  await documents.nth(2).click();
  await show();
  const other = (await preview.boundingBox())!;
  expect(Math.abs(other.width - narrower.width)).toBeLessThan(1);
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
  const quantity = quantityOf(page);
  await expect(quantity).toBeEditable();
  await quantity.fill("35");
  await readAgain(page);
  const again = await reader.current.next(2);
  await expect(page.getByRole("button", { name: "읽기 중지" })).toBeVisible();
  again.answer([slip({ items: [row({ quantity: 24 })] })]);
  await expect(quantity).toHaveValue("35");
  await page.getByRole("button", { name: "입력한 값 유지" }).click();
  await expect(page.getByText("수량 다시 읽은 값")).toHaveCount(0);
  await expect(quantity).toHaveValue("35");
});
