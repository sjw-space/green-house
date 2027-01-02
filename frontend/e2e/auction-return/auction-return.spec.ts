import {
  test,
  expect,
  type Page,
  type APIRequestContext,
} from "@playwright/test";
import { fact } from "./facts";
const control = async (
  request: APIRequestContext,
  body: Record<string, unknown>,
) =>
  (
    await request.post("http://127.0.0.1:14100/__control", { data: body })
  ).json();
async function chooseFarmReturn(page: Page) {
  await page.getByRole("button", { name: "유찰 처리", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "유찰 잔량 처리 방법 선택" });
  await dialog.getByRole("radio", { name: "농장 반환" }).check();
  await dialog.getByLabel("결정 사유").fill("유찰품 농장 반환");
  await dialog.getByRole("button", { name: "처리 방법 저장" }).click();
  await expect(dialog).not.toBeVisible();
}
async function openArrival(page: Page) {
  if (
    !(await page
      .getByRole("dialog", { name: "농장 반환", exact: true })
      .isVisible())
  ) {
    await page.getByRole("button", { name: "농장 반환", exact: true }).click();
  }
  await page
    .getByRole("button", { name: "실제 도착 등록", exact: true })
    .click();
  return page.getByRole("dialog", { name: "실제 반환품 도착 기록" });
}
async function fillArrival(page: Page) {
  const dialog = await openArrival(page);
  await expect(dialog.getByLabel("실제 도착일")).toHaveValue("2026-10-08");
  await dialog.getByLabel("도착 수량", { exact: true }).fill("10");
  await expect(
    dialog.getByText("대기 30분 중 · 20분은 계속 대기", { exact: true }),
  ).toBeVisible();
  await dialog
    .getByRole("combobox", { name: "품종", exact: true })
    .selectOption("9");
  await dialog.getByRole("radio", { name: "주의", exact: true }).check();
  await dialog.getByLabel("배치 규격").selectOption("SINGLE_POT");
  await dialog.getByRole("button", { name: "배치 칸", exact: true }).click();
  const picker = page.getByRole("dialog", { name: "반환품 배치 칸 선택" });
  // The picker opens from a table of fields: its own fields must not become rows of that table.
  const startCell = await picker.getByLabel("시작 칸").boundingBox();
  expect(startCell?.width).toBeGreaterThan(40);
  await picker.getByRole("button", { name: "선택 완료", exact: true }).click();
  return dialog;
}
test.beforeEach(async ({ page, request, context }) => {
  await control(request, { reset: true });
  await context.addCookies([
    {
      name: "JSESSIONID",
      value: "isolated-ui-fixture",
      url: "http://127.0.0.1:13100",
    },
  ]);
  await page.goto("/sales/auction?lotId=42");
  await expect(
    page.getByRole("button", { name: "유찰 처리", exact: true }),
  ).toBeEnabled();
});

test("confirms an inferred failure and updates the timeline without a reload", async ({
  page,
  request,
}) => {
  const line = {
    id: 421,
    quantity: 30,
    unitPrice: 0,
    amount: 0,
    inferredFailure: true,
    failureConfirmationAllowed: true,
  };
  const attempt = {
    id: 420,
    auctionDate: "2026-10-07",
    attemptNo: 1,
    attemptStatus: "FAILED",
  };
  await control(request, {
    lotOverride: { attempts: [{ ...attempt, resultLines: [line] }] },
  });
  await page.route(
    "**/api/auction-lots/42/results/421/confirm-failure",
    async (route) => {
      expect(route.request().method()).toBe("POST");
      expect(route.request().postDataJSON()).toEqual({ quantity: 30 });
      await control(request, {
        lotOverride: {
          attempts: [
            {
              ...attempt,
              resultLines: [
                {
                  ...line,
                  inferredFailureConfirmedAt: "2026-10-08T01:00:00",
                  failureConfirmationAllowed: false,
                },
              ],
            },
          ],
        },
      });
      const updated = await request.get(
        "http://127.0.0.1:14100/api/auction-lots/42",
      );
      await route.fulfill({ json: await updated.json() });
    },
  );

  await page.reload();
  const trigger = page.getByRole("button", { name: "유찰 확인", exact: true });
  const dialog = page.getByRole("dialog", { name: "유찰 확인" });
  await expect(
    page.getByText("30분 · 유찰 추정", { exact: true }),
  ).toBeVisible();
  await trigger.click();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();

  await trigger.click();
  await expect(dialog).toContainText("유찰 추정 30분을 확인해");
  await dialog.getByRole("button", { name: "실제 유찰로 확인" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByText("30분 · 유찰", { exact: true })).toBeVisible();
  await expect(trigger).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "경매 진행 타임라인" }),
  ).toBeFocused();
});

test("decision, partial physical arrival, blocked compensation and cancellation refresh current facts", async ({
  page,
  request,
}) => {
  const trigger = page.getByRole("button", {
    name: "유찰 처리",
    exact: true,
    includeHidden: true,
  });
  await trigger.click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await chooseFarmReturn(page);
  const unsoldEvent = page
    .getByRole("listitem")
    .filter({ hasText: "1차 유찰" });
  const placementButton = unsoldEvent.getByRole("button", {
    name: "농장 반환",
    exact: true,
  });
  await expect(placementButton).toBeEnabled();
  await expect(
    page.getByRole("button", { name: "실제 도착 등록", exact: true }),
  ).toHaveCount(0);
  await placementButton.click();
  await expect(
    page.getByRole("dialog", { name: "농장 반환", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(placementButton).toBeFocused();

  await expect(
    page.getByText("유찰 잔량 후속 처리", { exact: true }),
  ).toHaveCount(0);
  const placementBounds = await placementButton.boundingBox();
  const decisionBounds = await trigger.boundingBox();
  expect(placementBounds).not.toBeNull();
  expect(decisionBounds).not.toBeNull();
  expect(placementBounds!.x + placementBounds!.width).toBeLessThanOrEqual(
    decisionBounds!.x,
  );
  await expect(
    page
      .getByRole("listitem")
      .filter({ hasText: "1차 유찰" })
      .getByText("농장 반환", { exact: true }),
  ).toBeVisible();
  const dialog = await fillArrival(page);
  await dialog.getByRole("button", { name: "실제 도착 저장" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(
    page.getByRole("dialog", { name: "농장 반환", exact: true }),
  ).toBeVisible();
  await expect(fact(page, "도착 대기")).toHaveText("20분");
  await expect(trigger).toBeDisabled();
  await expect(
    page.getByText("생성 난 묶음 #901", { exact: false }),
  ).toBeVisible();
  await control(request, { rejectCancel: true });
  await page
    .getByRole("button", { name: "도착 취소 정정", exact: true })
    .click();
  const correction = page.getByRole("dialog", {
    name: "도착 취소 정정",
    exact: true,
  });
  await correction.getByLabel("도착 취소 사유").fill("도착 입력 정정");
  await correction.getByRole("button", { name: "도착 취소 저장" }).click();
  await expect(correction.getByRole("alert")).toContainText(
    "후속 사용을 먼저 정정하세요.",
  );
  await expect(trigger).toBeDisabled();
  await control(request, { rejectCancel: false });
  await correction.getByRole("button", { name: "도착 취소 저장" }).click();
  await expect(correction).not.toBeVisible();
  await expect(trigger).toBeEnabled();
  await expect(page.getByText("도착 취소됨", { exact: false })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "도착 취소 정정", exact: true }),
  ).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(placementButton).toBeFocused();
  await expect(
    page.getByText("생성 난 묶음 #901", { exact: false }),
  ).not.toBeVisible();
  const {
    data: { calls },
  } = await control(request, {});
  const arrival = calls.find((call: { path: string }) =>
    call.path.endsWith("/arrivals"),
  );
  expect(arrival.body.details).toMatchObject({
    varietyId: 9,
    quantity: 10,
    status: "주의",
    placementType: "SINGLE_POT",
    startPosition: 0,
    endPosition: 1,
  });
  expect(
    calls.some(
      (call: { path: string }) =>
        call.path.includes("inbound") || call.path.includes("confirm-return"),
    ),
  ).toBe(false);
});
test("an acknowledged arrival with a lost response replays the original input after reload", async ({
  page,
  request,
}) => {
  await chooseFarmReturn(page);
  const dialog = await fillArrival(page);
  await control(request, { loseNextResponse: true });
  await dialog.getByRole("button", { name: "실제 도착 저장" }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await dialog.getByRole("button", { name: "닫기", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "이전 요청 다시 확인" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page
      .getByRole("listitem")
      .filter({ hasText: "1차 유찰" })
      .getByText("농장 반환", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "이전 요청 다시 확인" }).click();
  await expect(
    page.getByRole("button", { name: "이전 요청 다시 확인" }),
  ).not.toBeVisible();
  await page.getByRole("button", { name: "농장 반환", exact: true }).click();

  await expect(fact(page, "도착 대기")).toHaveText("20분");
  await page.keyboard.press("Escape");
  await expect(fact(page, "도착 대기")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "유찰 처리", exact: true }),
  ).toBeDisabled();
  const {
    data: { calls },
  } = await control(request, {});
  const arrivals = calls.filter((call: { path: string }) =>
    call.path.endsWith("/arrivals"),
  );
  expect(arrivals).toHaveLength(2);
  expect(arrivals[1].body).toEqual(arrivals[0].body);
});

test("a failing photo lookup does not hold up saving a decision", async ({
  page,
}) => {
  await page.route("**/api/auction-lots/42/sources", (route) =>
    route.fulfill({ status: 500, json: { error: { code: "INTERNAL_ERROR" } } }),
  );
  await page.reload();
  await page.getByRole("button", { name: "유찰 처리", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "유찰 잔량 처리 방법 선택" });
  await dialog.getByRole("radio", { name: "농장 반환" }).check();
  await dialog.getByLabel("결정 사유").fill("유찰품 농장 반환");
  await dialog.getByRole("button", { name: "처리 방법 저장" }).click();
  // Retries of the lookup alone would take seven seconds.
  await expect(dialog).not.toBeVisible({ timeout: 4000 });
});

test("follow-up is opened from the current unsold event, excluding older and inferred events", async ({
  page,
  request,
}) => {
  await expect(
    page.getByRole("button", { name: "처리 방법 선택", exact: true }),
  ).toHaveCount(0);
  const event = page.getByRole("listitem").filter({ hasText: "1차 유찰" });
  await expect(
    event.getByRole("button", { name: "유찰 처리", exact: true }),
  ).toBeEnabled();
  await control(request, {
    lotOverride: {
      followUpAttemptId: 430,
      attempts: [
        {
          id: 420,
          auctionDate: "2026-10-05",
          attemptNo: 1,
          attemptStatus: "FAILED",
          resultLines: [{ id: 421, quantity: 30, unitPrice: 0, amount: 0 }],
        },
        {
          id: 430,
          auctionDate: "2026-10-07",
          attemptNo: 2,
          attemptStatus: "PARTIALLY_SOLD",
          resultLines: [
            { id: 431, quantity: 10, unitPrice: 100, amount: 1000 },
            { id: 432, quantity: 20, unitPrice: 0, amount: 0 },
          ],
        },
      ],
    },
  });
  await page.reload();
  await expect(
    page
      .getByRole("listitem")
      .filter({ hasText: "1차 유찰" })
      .getByRole("button", { name: "유찰 처리" }),
  ).toHaveCount(0);
  const latest = page
    .getByRole("listitem")
    .filter({ hasText: "2차 부분 낙찰" });
  await expect(latest.getByRole("button", { name: "유찰 처리" })).toBeEnabled();
  await latest.getByRole("button", { name: "유찰 처리" }).click();
  await expect(
    page.getByRole("dialog", { name: "유찰 잔량 처리 방법 선택" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await control(request, {
    lotOverride: {
      followUpAttemptId: null,
      attempts: [
        {
          id: 440,
          auctionDate: "2026-10-08",
          attemptNo: 3,
          attemptStatus: "RETURN_INFERRED",
          resultLines: [{ id: 441, quantity: 30, unitPrice: 0, amount: 0 }],
        },
      ],
    },
  });
  await page.reload();
  await expect(
    page.getByRole("button", { name: "유찰 처리", exact: true }),
  ).toHaveCount(0);
});

test("the arrival count stays within what waits, and a counted one is asked about before it is dropped", async ({
  page,
}) => {
  await chooseFarmReturn(page);
  await page.getByRole("button", { name: "농장 반환", exact: true }).click();
  await page
    .getByRole("button", { name: "실제 도착 등록", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "실제 반환품 도착 기록" });
  const quantity = dialog.getByLabel("도착 수량", { exact: true });
  const less = dialog.getByRole("button", { name: "1분 줄이기" });
  const more = dialog.getByRole("button", { name: "1분 늘리기" });
  await expect(dialog.getByText("대기 30분이 모두 도착")).toBeVisible();
  await more.click();
  await expect(quantity).toHaveValue("30");
  await less.click();
  await expect(quantity).toHaveValue("29");
  await expect(
    dialog.getByText("대기 30분 중 · 1분은 계속 대기"),
  ).toBeVisible();

  await page.keyboard.press("Escape");
  const question = page.getByRole("dialog", {
    name: "작성 중인 내용을 버리고 닫을까요?",
  });
  await question.getByRole("button", { name: "계속 작성" }).click();
  await expect(quantity).toHaveValue("29");

  await quantity.fill("31");
  await expect(dialog.getByText("대기 30분보다 많습니다")).toBeVisible();
  await dialog.getByRole("radio", { name: /기록만 등록/ }).check();
  await dialog.getByRole("button", { name: "실제 도착 저장" }).click();
  // The browser refuses the number, so the window stays.
  await expect(quantity).toBeFocused();
  await expect(dialog).toBeVisible();
});

test("an open list in a window scrolls, and Escape or a press beside the window closes only the list", async ({
  page,
}) => {
  await page.route("**/api/varieties**", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    const list: { id: number; name: string }[] =
      body.data.varieties ?? body.data;
    for (let id = 1000; id < 1040; id++)
      list.push({ ...list[0], id, name: `목록 품종 ${id}` });
    await route.fulfill({ response, json: body });
  });
  await chooseFarmReturn(page);
  await page.getByRole("button", { name: "농장 반환", exact: true }).click();
  await page
    .getByRole("button", { name: "실제 도착 등록", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "실제 반환품 도착 기록" });
  const variety = dialog.getByRole("combobox", { name: "품종", exact: true });
  const option = (id: number) =>
    page.getByRole("option", { name: new RegExp(`목록 품종 ${id}$`) });

  await variety.click();
  await expect(option(1002)).toBeInViewport();
  await expect(option(1030)).not.toBeInViewport();
  await option(1002).hover();
  await page.mouse.wheel(0, 2000);
  await expect(option(1039)).toBeInViewport();

  await page.keyboard.press("Escape");
  await expect(option(1039)).not.toBeInViewport();
  await expect(dialog).toBeVisible();

  await variety.click();
  await expect(option(1002)).toBeInViewport();
  await page.mouse.click(10, 10);
  await expect(option(1002)).not.toBeInViewport();
  await expect(dialog).toBeVisible();

  await variety.click();
  await option(1003).click();
  await expect(variety).toHaveValue("1003");
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("dialog", { name: "작성 중인 내용을 버리고 닫을까요?" }),
  ).toBeVisible();
});

test("record-only arrival needs no Farm fields and cancellation restores the pending lot quantity", async ({
  page,
  request,
}) => {
  await chooseFarmReturn(page);
  await page.getByRole("button", { name: "농장 반환", exact: true }).click();
  await page
    .getByRole("button", { name: "실제 도착 등록", exact: true })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "실제 반환품 도착 기록",
    exact: true,
  });
  await dialog
    .getByRole("radio", {
      name: "이미 재고에 반영됨 · 기록만 등록",
      exact: true,
    })
    .check();
  await expect(
    dialog.getByRole("combobox", { name: "품종", exact: true }),
  ).toHaveCount(0);
  await dialog.getByLabel("도착 수량", { exact: true }).fill("10");
  await dialog
    .getByRole("button", { name: "실제 도착 저장", exact: true })
    .click();
  const farm = page.getByRole("dialog", { name: "농장 반환", exact: true });
  await expect(
    farm.getByText("재고 반영 없이 기록만 등록", { exact: false }),
  ).toBeVisible();
  await expect(fact(farm, "도착 대기")).toHaveText("20분");
  await farm
    .getByRole("button", { name: "도착 취소 정정", exact: true })
    .click();
  const cancel = page.getByRole("dialog", {
    name: "도착 취소 정정",
    exact: true,
  });
  await expect(cancel.getByText(/도착 기록만 취소/)).toBeVisible();
  await cancel.getByLabel("도착 취소 사유").fill("도착 정정");
  await cancel
    .getByRole("button", { name: "도착 취소 저장", exact: true })
    .click();
  await expect(fact(farm, "도착 대기")).toHaveText("30분");
  const {
    data: { calls },
  } = await control(request, {});
  const arrival = calls.find((call: { path: string }) =>
    call.path.endsWith("/arrivals"),
  );
  expect(arrival.body).toMatchObject({ quantity: 10, recordOnly: true });
  expect(arrival.body.details).toBeUndefined();
  expect(arrival.body.bedZoneId).toBeUndefined();
});

const expiredWithoutFailure = {
  shippedQuantity: 120,
  soldQuantity: 90,
  followUpAttemptId: null,
  attempts: [
    {
      id: 420,
      auctionDate: "2026-10-07",
      attemptNo: 1,
      attemptStatus: "SOLD",
      resultLines: [{ id: 421, quantity: 90, unitPrice: 100, amount: 9000 }],
    },
  ],
  openReviews: [
    {
      id: 77,
      reviewType: "WINDOW_EXPIRED",
      reason: "경매 기간 만료 반환 추정",
      openedAt: "2026-10-08T00:00:00",
      windowEndDate: "2026-10-07",
    },
  ],
  availableActions: ["DECIDE_FOLLOW_UP", "DISMISS_REVIEW"],
};

test("a remainder without an unsold auction is closed from the expired review", async ({
  page,
  request,
}) => {
  await expect(
    page.getByRole("button", { name: "잔량 처리", exact: true }),
  ).toHaveCount(0);
  await control(request, { lotOverride: expiredWithoutFailure });
  await page.reload();
  const review = page
    .getByRole("listitem")
    .filter({ hasText: "경매 기간 만료 · 30분 남음" });
  await expect(review).toContainText("반환 또는 정산 누락 여부 확인");
  await expect(review).not.toContainText("반환 추정");
  await expect(review.getByRole("button", { name: "검토 닫기" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "유찰 처리", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByText("경매장 처리", { exact: true })).toHaveCount(0);

  const trigger = review.getByRole("button", { name: "잔량 처리" });
  await trigger.click();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await trigger.click();
  const dialog = page.getByRole("dialog", {
    name: "잔량 처리 방법 선택",
    exact: true,
  });
  await expect(fact(dialog, "남은 수량")).toHaveText("30분");
  await dialog.getByRole("radio", { name: "경매장 처리" }).check();
  await dialog.getByLabel("결정 사유").fill("경매장 수량 오기로 미정산 종결");
  await dialog.getByRole("button", { name: "처리 방법 저장" }).click();
  await expect(dialog).not.toBeVisible();

  await expect(review).toHaveCount(0);
  await expect(
    page.getByText("경매장 처리", { exact: true }).locator(".."),
  ).toContainText("30분");
  await expect(
    page.getByRole("button", { name: "잔량 처리", exact: true }),
  ).toHaveCount(0);
  const {
    data: { calls },
  } = await control(request, {});
  expect(calls).toHaveLength(1);
  expect(calls[0].body).toMatchObject({
    method: "AUCTION_DISPOSAL",
    reason: "경매장 수량 오기로 미정산 종결",
  });
});

test("a farm return chosen from the expired review still records its arrival", async ({
  page,
  request,
}) => {
  await control(request, { lotOverride: expiredWithoutFailure });
  await page.reload();
  await page.getByRole("button", { name: "잔량 처리", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "잔량 처리 방법 선택" });
  await dialog.getByRole("radio", { name: "농장 반환" }).check();
  await dialog.getByLabel("결정 사유").fill("농장 반환");
  await dialog.getByRole("button", { name: "처리 방법 저장" }).click();
  await expect(dialog).not.toBeVisible();

  const remainder = page
    .getByRole("listitem")
    .filter({ hasText: "잔량 처리 · 농장 반환" });
  await expect(
    remainder.getByRole("button", { name: "잔량 처리" }),
  ).toBeEnabled();
  await remainder.getByRole("button", { name: "농장 반환" }).click();
  await expect(
    page
      .getByRole("dialog", { name: "농장 반환", exact: true })
      .getByRole("button", { name: "실제 도착 등록" }),
  ).toBeEnabled();
});

test("the place picker says what is in the way, and opens again at the picked bed", async ({
  page,
}) => {
  const beds = [1, 2, 3, 4].map((number) => ({
    id: number * 10,
    houseId: 1,
    houseNumber: 1,
    number,
    displayOrder: number,
    positionUnitCount: 10,
    bedZones: [
      {
        id: number * 100,
        physicalBedId: number * 10,
        physicalBedNumber: number,
        houseId: 1,
        houseNumber: 1,
        name: "왼쪽",
        side: "LEFT",
        sortOrder: 1,
        active: true,
        orchidGroups:
          number === 4
            ? [
                {
                  id: 900,
                  bedZoneId: 400,
                  varietyName: "먼저 놓인 품종",
                  quantity: 40,
                  startPosition: 0,
                  endPosition: 4,
                },
              ]
            : [],
      },
    ],
  }));
  const answer = (path: string, data: unknown) =>
    page.route(
      (url) => url.pathname === path,
      (route) => route.fulfill({ json: { success: true, data } }),
    );
  await answer("/api/houses", [
    { id: 1, number: 1, name: "1동", memo: null, physicalBeds: beds },
  ]);
  await answer("/api/farm-status/orchid-management/bed-order", beds);
  await answer("/api/farm-status/orchid-management", {
    beds,
    bedOrder: [],
    totalBeds: beds.length,
  });
  await page.reload();
  await chooseFarmReturn(page);
  const arrival = await openArrival(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const place = arrival.getByRole("button", { name: "배치 칸", exact: true });
  await place.click();

  const picker = page.getByRole("dialog", { name: "반환품 배치 칸 선택" });
  const submit = picker.getByRole("button", { name: "선택 완료" });
  for (const number of [2, 3, 4]) {
    await picker.getByRole("button", { name: "다음 다이" }).click();
    await expect(
      picker.getByText(`1동 ${number}다이 ${number} / 4`),
    ).toBeVisible();
  }
  const cell = (number: number) =>
    picker
      .locator('[data-zone-id="400"]')
      .getByRole("button", { name: new RegExp(`^왼쪽 ${number}칸`) });
  await cell(4).click();
  await expect(
    picker.getByText("1–4칸은 먼저 놓인 품종 40분이 이미 있는 자리입니다."),
  ).toBeVisible();
  await expect(submit).toBeDisabled();

  await picker.getByLabel("시작 칸").fill("6");
  await picker.getByLabel("시작 칸").blur();
  await picker.getByLabel("끝 칸").fill("8");
  await picker.getByLabel("끝 칸").blur();
  await submit.click();
  await expect(place).toContainText("1동 4다이 왼쪽 6–8칸");

  await place.click();
  await expect(picker.getByText("1동 4다이 4 / 4")).toBeVisible();
  await expect(cell(7)).toBeInViewport();

  // Wide, three beds fit side by side: it opens at the fourth too.
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 1440, height: 900 });
  await place.click();
  await expect(picker.getByText("4개 중 4다이", { exact: true })).toBeVisible();
  await expect(cell(7)).toBeInViewport();
});
