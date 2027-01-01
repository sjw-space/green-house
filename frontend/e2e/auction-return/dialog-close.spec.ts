import { test, expect, type Page } from "@playwright/test";

test.beforeEach(async ({ page, request, context }) => {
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
  await page.goto("/sales/auction?lotId=42");
});

async function openDecision(page: Page) {
  const opener = page.getByRole("button", { name: "유찰 처리", exact: true });
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "유찰 잔량 처리 방법 선택" });
  await expect(dialog).toBeVisible();
  return { opener, dialog };
}

const pressBeside = (page: Page) => page.mouse.click(10, 10);

test("a window with nothing entered closes at once and gives the focus back", async ({
  page,
}) => {
  const { opener, dialog } = await openDecision(page);
  await pressBeside(page);
  await expect(dialog).toHaveCount(0);

  await opener.click();
  await dialog.getByRole("button", { name: "창 닫기", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test("a window with something entered ignores a press beside it and asks before closing", async ({
  page,
}) => {
  const { dialog } = await openDecision(page);
  const reason = dialog.getByLabel("결정 사유");
  await reason.fill("유찰품 농장 반환");
  const question = page.getByRole("dialog", {
    name: "작성 중인 내용을 버리고 닫을까요?",
  });
  await page.keyboard.press("Escape");
  await question.getByRole("button", { name: "계속 작성" }).click();
  await expect(question).toHaveCount(0);
  await expect(reason).toHaveValue("유찰품 농장 반환");
  await expect(reason).toBeFocused();

  await pressBeside(page);
  await expect(page.getByRole("dialog")).toHaveCount(1);

  await dialog.getByRole("button", { name: "창 닫기", exact: true }).click();
  await question.getByRole("button", { name: "버리고 닫기" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("a window stays open until its save ends", async ({ page }) => {
  let answer = () => {};
  const answered = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await page.route("**/api/auction-lots/42/follow-up**", async (route) => {
    if (route.request().method() !== "GET") await answered;
    await route.continue();
  });
  const { dialog } = await openDecision(page);
  await dialog.getByRole("radio", { name: "농장 반환" }).check();
  await dialog.getByLabel("결정 사유").fill("유찰품 농장 반환");
  await dialog.getByRole("button", { name: "처리 방법 저장" }).click();

  await expect(
    dialog.getByRole("button", { name: "창 닫기", exact: true }),
  ).toBeDisabled();
  await page.keyboard.press("Escape");
  await pressBeside(page);
  await expect(page.getByRole("dialog")).toHaveCount(1);

  answer();
  await expect(dialog).toHaveCount(0);
});
