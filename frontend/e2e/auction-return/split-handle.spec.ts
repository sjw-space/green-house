import { expect, test } from "@playwright/test";

test("the width between the list and the detail is dragged, kept after a reload and given back", async ({
  page,
  context,
}) => {
  await context.addCookies([
    {
      name: "JSESSIONID",
      value: "isolated-ui-fixture",
      url: "http://127.0.0.1:13100",
    },
  ]);
  await page.goto("/sales/slips");
  const handle = page.getByRole("separator", { name: "목록과 상세 너비 조절" });
  const left = async () => (await handle.boundingBox())!.x;
  await expect(page.getByRole("cell").first()).toBeVisible();
  const initial = await left();

  // The first press can come before the page is ready for it.
  await expect(async () => {
    const x = await left();
    await page.mouse.move(x + 6, 400);
    await page.mouse.down();
    await page.mouse.move(initial + 106, 400, { steps: 4 });
    await page.mouse.up();
    expect(Math.abs((await left()) - initial - 100)).toBeLessThan(2);
  }).toPass();

  await page.reload();
  await expect
    .poll(async () => Math.abs((await left()) - initial - 100))
    .toBeLessThan(2);

  await handle.focus();
  await page.keyboard.press("ArrowLeft");
  await expect.poll(async () => (await left()) < initial + 90).toBe(true);

  await handle.dblclick();
  await expect
    .poll(async () => Math.abs((await left()) - initial))
    .toBeLessThan(2);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(handle).toBeHidden();
});
