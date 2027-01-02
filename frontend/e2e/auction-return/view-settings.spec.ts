import { expect, test, type Page } from "@playwright/test";

test.beforeEach(async ({ request, context }) => {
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
});

/** The button drawn by the server does nothing until the page's script is ready. */
async function press(page: Page, name: string, pressed: boolean) {
  const button = page.getByRole("button", { name, exact: true });
  await expect(async () => {
    if ((await button.getAttribute("aria-pressed")) !== String(pressed))
      await button.click({ timeout: 1500 });
    await expect(button).toHaveAttribute("aria-pressed", String(pressed), {
      timeout: 1500,
    });
  }).toPass({ timeout: 15000 });
}

const pressed = (page: Page, name: string) =>
  expect(page.getByRole("button", { name, exact: true }));

test("the farm map keeps its layout and colours after another screen", async ({
  page,
}) => {
  await page.goto("/farm-status");
  await press(page, "실제 배치", true);
  await press(page, "년생", true);
  await page.getByRole("link", { name: "난 묶음 관리" }).first().click();
  await expect(page).toHaveURL(/orchid-groups/);
  await page.getByRole("link", { name: "농장 현황" }).first().click();
  await expect(page).toHaveURL(/farm-status$/);
  await pressed(page, "실제 배치").toHaveAttribute("aria-pressed", "true");
  await pressed(page, "년생").toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await pressed(page, "실제 배치").toHaveAttribute("aria-pressed", "true");
  await pressed(page, "년생").toHaveAttribute("aria-pressed", "true");
});

test("the beds keep the real layout and the scale after another screen", async ({
  page,
}) => {
  await page.goto("/orchid-groups");
  await press(page, "실제 배치", true);
  await press(page, "눈금", false);
  await page.getByRole("link", { name: "농장 현황" }).first().click();
  await expect(page).toHaveURL(/farm-status/);
  // The two screens do not share the choice: the map has its own.
  await pressed(page, "실제 배치").toHaveAttribute("aria-pressed", "false");
  await page.getByRole("link", { name: "난 묶음 관리" }).first().click();
  await expect(page).toHaveURL(/orchid-groups/);
  await pressed(page, "실제 배치").toHaveAttribute("aria-pressed", "true");
  await pressed(page, "눈금").toHaveAttribute("aria-pressed", "false");
});
