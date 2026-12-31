import { expect, test } from "@playwright/test";
import { openSlipForm } from "./slip-form";

test.use({ viewport: { width: 390, height: 844 } });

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

test("phone: an auction house is registered from a slip and stays unregistered when refused", async ({
  page,
}) => {
  const house = { id: 81, name: "새벽경매장", active: true };
  let refuse = true;
  const sent: { name: string; partnerType: string }[] = [];
  await page.route(/\/api\/business-partners\/81\/option$/, (route) =>
    route.fulfill({ json: { data: house } }),
  );
  await page.route("**/api/business-partners", (route) => {
    sent.push(route.request().postDataJSON());
    return refuse
      ? route.fulfill({
          status: 400,
          json: {
            error: { code: "INVALID", message: "등록할 수 없는 이름입니다." },
          },
        })
      : route.fulfill({
          status: 201,
          json: { data: { ...house, partnerType: "AUCTION_HOUSE" } },
        });
  });

  await page.goto("/sales/slips");
  const form = await openSlipForm(page);
  await form.getByRole("button", { name: "경매 판매", exact: true }).click();
  const field = form.getByRole("combobox", { name: "경매장", exact: true });
  await field.click();
  // Nothing was read from a photo, so there is nothing to register until a name is typed.
  await expect(page.getByRole("listbox").getByRole("option")).toHaveText([
    "경매 선택지",
  ]);
  await field.fill("새벽경매장");
  await page.getByRole("option", { name: "+ “새벽경매장” 새로 등록" }).click();

  const register = page.getByRole("dialog", { name: "새 경매장 등록" });
  await expect(register.getByLabel("경매장 이름")).toHaveValue("새벽경매장");
  await expect(register.getByLabel("거래처 유형")).toHaveCount(0);
  const save = register.getByRole("button", {
    name: "등록하고 이 전표에 선택",
  });
  await expect(save).toBeInViewport({ ratio: 1 });
  if (process.env.SHOTS)
    await page.screenshot({ path: `${process.env.SHOTS}/phone-register.png` });
  await save.click();
  await expect(register.getByText("등록할 수 없는 이름입니다.")).toBeVisible();

  refuse = false;
  await save.click();
  await expect(register).toHaveCount(0);
  await expect(form.getByText("새벽경매장", { exact: true })).toBeVisible();
  expect(sent).toMatchObject([
    { name: "새벽경매장", partnerType: "AUCTION_HOUSE" },
    { name: "새벽경매장", partnerType: "AUCTION_HOUSE" },
  ]);
});
