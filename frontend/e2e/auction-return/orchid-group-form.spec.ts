import { expect, test, type Page } from "@playwright/test";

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
            {
              id: 9,
              name: "반환 테스트 품종",
              genus: "호접란",
              defaultPotSize: null,
              active: true,
            },
          ],
          page: 0,
          size: 20,
          totalElements: 1,
          totalPages: 1,
        },
      },
    }),
  );
});

const EMPTY = 6;
const FILLED = 16;

/** Presses a cell of a zone; the beds of this fixture have ten. */
async function pressCell(page: Page, zoneId: number, cell: number) {
  const box = (await page
    .getByTestId(`bed-zone-${zoneId}`)
    .locator("div.grid")
    .boundingBox())!;
  await page.mouse.click(
    box.x + box.width / 2,
    box.y + (box.height / 10) * (10 - cell + 0.5),
  );
}

const panel = (page: Page) =>
  page.getByRole("complementary", { name: "난 묶음 목록과 입력" });

async function openCreate(page: Page) {
  await page.goto("/orchid-groups");
  const title = panel(page).getByRole("heading", { name: "난 묶음 추가" });
  await expect(async () => {
    if (!(await title.isVisible()))
      await page
        .getByRole("button", { name: "난 묶음 추가", exact: true })
        .click({ timeout: 1500 });
    await expect(title).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 15000 });
}

async function expectPlace(page: Page, zone: string, from: string, to: string) {
  await expect(panel(page).getByText(zone, { exact: true })).toBeVisible();
  await expect(panel(page).getByLabel("시작 칸")).toHaveValue(from);
  await expect(panel(page).getByLabel("끝 칸")).toHaveValue(to);
}

test("cells go into the open form, and nothing else on the map closes it", async ({
  page,
}) => {
  const sent: unknown[] = [];
  await page.route("**/api/orchid-groups", (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    sent.push(route.request().postDataJSON());
    return sent.length === 1
      ? route.fulfill({
          status: 503,
          json: { error: { code: "DOWN", message: "연결이 끊겼습니다." } },
        })
      : route.fulfill({ status: 201, json: { data: null } });
  });
  await openCreate(page);
  await expect(panel(page).getByText("배치도에서 누르세요")).toBeVisible();
  await expect(panel(page).getByLabel(/^품종/)).toBeVisible();

  // No button comes first. The second cell may be below the first one.
  await pressCell(page, EMPTY, 8);
  await pressCell(page, EMPTY, 5);
  await expectPlace(page, "1동 1다이 반환 구역", "5", "8");

  // A single cell in one zone, then another zone: it starts anew there.
  await pressCell(page, EMPTY, 2);
  await expectPlace(page, "1동 1다이 반환 구역", "2", "2");
  await pressCell(page, FILLED, 2);
  await expectPlace(page, "1동 1다이 반환 구역", "2", "2");
  await pressCell(page, FILLED, 6);
  await expectPlace(page, "1동 1다이 보정 구역", "6", "6");

  // Typing one end keeps the other, and names of beds and zones do not select.
  await panel(page).getByLabel("끝 칸").fill("9");
  await expectPlace(page, "1동 1다이 보정 구역", "6", "9");
  await page.getByTestId("bed-name-2").click();
  await page.getByTestId(`zone-name-${EMPTY}`).click();
  await expectPlace(page, "1동 1다이 보정 구역", "6", "9");

  // Looking at another house keeps the place, until a cell there is pressed.
  await page.getByLabel("동 이동").selectOption({ label: "2동" });
  await expect(page.getByTestId("zone-name-30")).toBeInViewport();
  await expectPlace(page, "1동 1다이 보정 구역", "6", "9");

  const variety = panel(page).getByRole("combobox", { name: /^품종/ });
  await variety.fill("반환");
  await page.getByRole("option", { name: /반환 테스트 품종/ }).click();
  await panel(page).getByLabel("수량").fill("30");

  // A failed save keeps everything, the place too.
  const save = panel(page).getByRole("button", { name: "저장", exact: true });
  await save.click();
  await expect(panel(page).getByText(/연결이 끊겼습니다/)).toBeVisible();
  await expectPlace(page, "1동 1다이 보정 구역", "6", "9");
  await save.click();
  await expect(
    panel(page).getByRole("heading", { name: "난 묶음 추가" }),
  ).toHaveCount(0);
  expect(sent).toHaveLength(2);
  expect(sent[1]).toMatchObject({
    bedZoneId: FILLED,
    varietyId: 9,
    quantity: 30,
    startPosition: 5,
    endPosition: 9,
  });
});

test("the form asks before it drops what was entered", async ({ page }) => {
  const ask = page.getByRole("dialog", {
    name: "작성 중인 내용을 버리고 닫을까요?",
  });
  const title = panel(page).getByRole("heading", { name: "난 묶음 추가" });
  const cancel = panel(page).getByRole("button", { name: "취소" });
  await openCreate(page);
  // Nothing was entered by moving through the fields.
  await panel(page).getByLabel("시작 칸").focus();
  await panel(page).getByLabel("끝 칸").focus();
  await panel(page).getByLabel("메모").focus();
  await cancel.click();
  await expect(title).toHaveCount(0);

  const create = page.getByRole("button", {
    name: "난 묶음 추가",
    exact: true,
  });
  await create.click();
  await panel(page).getByLabel("메모").fill("입구 쪽");
  await cancel.click();
  await ask.getByRole("button", { name: "계속 작성" }).click();
  await expect(panel(page).getByLabel("메모")).toHaveValue("입구 쪽");
  // The path below the map leads away from the form too.
  await create.click();
  await ask.getByRole("button", { name: "버리고 닫기" }).click();
  await expect(title).toHaveCount(0);

  // Only a place was picked; the next form does not start with it.
  await create.click();
  await expect(panel(page).getByLabel("메모")).toHaveValue("");
  await pressCell(page, EMPTY, 4);
  await cancel.click();
  await ask.getByRole("button", { name: "버리고 닫기" }).click();
  await create.click();
  await expect(panel(page).getByText("배치도에서 누르세요")).toBeVisible();
});

test("a group is corrected at a place picked on the map, after the warning", async ({
  page,
}) => {
  const sent: unknown[] = [];
  await page.route("**/api/orchid-groups/99", (route) => {
    if (route.request().method() === "GET") return route.fallback();
    sent.push(route.request().postDataJSON());
    return route.fulfill({ json: { data: null } });
  });
  await page.goto("/orchid-groups");
  const correct = panel(page).getByRole("button", {
    name: "보정",
    exact: true,
  });
  await expect(async () => {
    await pressCell(page, FILLED, 2);
    await expect(correct).toBeEnabled({ timeout: 1500 });
  }).toPass({ timeout: 15000 });
  await correct.click();
  await expectPlace(page, "1동 1다이 보정 구역", "1", "3");
  // Its own cells are free for it.
  await pressCell(page, FILLED, 3);
  await pressCell(page, FILLED, 5);
  await expectPlace(page, "1동 1다이 보정 구역", "3", "5");
  const save = panel(page).getByRole("button", { name: "보정 저장" });
  await save.click();
  await expect(panel(page).getByText(/보정은 작업 이력이 남지/)).toBeVisible();
  expect(sent).toHaveLength(0);
  await save.click();
  await expect(save).toHaveCount(0);
  expect(sent).toMatchObject([{ startPosition: 2, endPosition: 5 }]);
});
