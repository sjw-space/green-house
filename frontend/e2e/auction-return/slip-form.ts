import { expect, type Locator, type Page } from "@playwright/test";

/**
 * "전표 작성"에서 직접 입력을 골라 작성 창을 연다. 서버가 그린 버튼은 화면 스크립트가 준비되기 전에
 * 누르면 반응하지 않으므로, 등록 방법 창이 보일 때까지 다시 누른다.
 */
export async function openSlipForm(page: Page) {
  const method = page.getByRole("dialog", { name: "전표 등록", exact: true });
  await expect(async () => {
    if (!(await method.isVisible()))
      await page
        .getByRole("button", { name: "전표 작성", exact: true })
        .click({ timeout: 1500 });
    await expect(method).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 15000 });
  await method.getByRole("button", { name: /^직접 입력/ }).click();
  return page.getByRole("dialog", { name: "전표 작성", exact: true });
}

/** 판매 유형이나 등록 방법을 고른다. 넓은 화면은 라디오, 휴대폰은 단추다. */
export async function chooseSlipOption(form: Locator, name: string) {
  const options = { name: new RegExp(`^${name}`) };
  await form
    .getByRole("radio", options)
    .or(form.getByRole("button", options))
    .click();
}
