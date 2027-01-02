import { expect, test, type Page } from "@playwright/test";
import { installFarmSelectionFixture } from "./farm-selection-fixture";
import { chooseSlipOption, openPhoneItem, openSlipForm } from "./slip-form";

// The genus and the variety that the fixture server names as registered.
const genus = "호접란";
const registered = "반환 테스트 품종";
const variety = (id: number, name: string, extra = {}) => ({
  id,
  code: `V-${id}`,
  name,
  genus,
  unnamed: name.startsWith("무명-"),
  alias: null,
  defaultPotSize: null,
  color: null,
  active: true,
  description: null,
  memo: null,
  connectedGroupCount: 0,
  totalQuantity: 0,
  saleableQuantity: 0,
  recentInboundDate: null,
  recentWorkDate: null,
  createdAt: "2026-10-01T00:00:00",
  updatedAt: "2026-10-01T00:00:00",
  ...extra,
});
const varieties = [
  variety(9, registered),
  variety(10, "저녁놀"),
  variety(11, "무명-2"),
];
const pageOf = (content: object[]) => ({
  data: {
    content,
    page: 0,
    size: 20,
    totalElements: content.length,
    totalPages: 1,
  },
});
const shot = (page: Page, name: string) =>
  process.env.SHOTS
    ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png` })
    : undefined;

let searches: URLSearchParams[];

test.beforeEach(async ({ request, context, page }) => {
  searches = [];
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
  await page.route("**/api/varieties?**", (route) => {
    const params = new URL(route.request().url()).searchParams;
    searches.push(params);
    const keyword = params.get("keyword") ?? "";
    return route.fulfill({
      json: pageOf(
        varieties.filter(
          (item) =>
            `${item.name} ${item.genus}`.includes(keyword) &&
            (params.get("unnamed") !== "true" || item.unnamed),
        ),
      ),
    });
  });
  await page.route(/\/api\/varieties\/\d+\/(orchid-groups|merges)$/, (route) =>
    route.fulfill({ json: { data: [] } }),
  );
});

for (const viewport of [
  { width: 1440, height: 1000 },
  { width: 390, height: 844 },
]) {
  test.describe(`${viewport.width}px`, () => {
    test.use({ viewport });

    test("a slip line that names no single variety is chosen below the list", async ({
      page,
    }) => {
      const entries = [
        { id: 63, genus, name: genus, kind: "SLIP_GENUS" },
        { id: null, genus, name: "혼합", kind: "SLIP_MIXED" },
        { id: null, genus, name: "무명", kind: "SLIP_NAMELESS" },
      ];
      const chosen: unknown[] = [];
      await page.route("**/api/varieties/slip-names**", (route) => {
        const request = route.request();
        if (request.method() === "GET") {
          const typed = new URL(request.url()).searchParams.get("keyword");
          return route.fulfill({
            json: { data: typed ? entries : entries.slice(0, 1) },
          });
        }
        chosen.push(request.postDataJSON());
        return chosen.length === 1
          ? route.fulfill({
              status: 503,
              json: { error: { code: "DOWN", message: "연결이 끊겼습니다." } },
            })
          : route.fulfill({ json: { data: { ...entries[1], id: 96 } } });
      });
      await page.goto("/sales/slips");
      const form = await openSlipForm(page);
      await chooseSlipOption(form, "기록만 등록");
      const item = viewport.width < 1024 ? await openPhoneItem(page) : form;
      const field = item.getByRole("combobox", { name: /^품종명 \/ 속/ });
      const group = page.getByRole("group", {
        name: "품종을 하나로 못 적을 때",
      });

      await field.click();
      await expect(group.getByRole("option")).toHaveText(["호접란 품종 모름"]);
      await field.fill("호접");
      await expect(page.getByRole("listbox").getByRole("option")).toHaveCount(
        6,
      );
      await expect(group.getByRole("option")).toHaveText([
        "호접란 품종 모름",
        "혼합 / 호접란 여러 품종",
        "무명 / 호접란 이름 없는 꽃",
      ]);
      for (const option of await group.getByRole("option").all())
        await expect(option).toBeInViewport({ ratio: 0.9 });
      await shot(page, `slip-open-${viewport.width}`);

      const mixed = page.getByRole("option", { name: /^혼합 \/ 호접란/ });
      await mixed.click();
      await expect(item.getByText(/연결이 끊겼습니다/)).toBeVisible();
      await field.fill("혼합");
      await mixed.click();
      await expect(
        item.getByTitle("혼합 / 호접란", { exact: true }),
      ).toBeVisible();
      await expect(item.getByText(/연결이 끊겼습니다/)).toHaveCount(0);
      expect(chosen).toEqual([
        { genus, kind: "SLIP_MIXED" },
        { genus, kind: "SLIP_MIXED" },
      ]);
      await expect(
        item.getByText("섞인 품종과 수량을 품목 메모에 적어 주세요."),
      ).toBeVisible();
      await expect(item.getByLabel("품목 메모")).toHaveAttribute(
        "placeholder",
        "예: 저녁놀 12, 노을빛 8",
      );
      await shot(page, `slip-mixed-${viewport.width}`);

      // A registered entry needs no request, and the genus alone asks for no memo.
      await field.click();
      await group.getByRole("option", { name: /^호접란/ }).click();
      await expect(item.getByLabel("품목 메모")).not.toHaveAttribute(
        "placeholder",
        /^예:/,
      );
      expect(chosen).toHaveLength(2);
    });
  });
}

/** The page drawn by the server does nothing until its script is ready. */
async function openVarieties(page: Page) {
  await page.goto("/inventory/variety");
  const create = page.getByRole("button", { name: "새 품종 등록" });
  const dialog = page.getByRole("dialog", { name: "새 품종 등록" });
  await expect(async () => {
    if (!(await dialog.isVisible())) await create.click({ timeout: 1500 });
    await expect(dialog).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 15000 });
  return dialog;
}

test("a variety without a name is registered under a number and shown", async ({
  page,
}) => {
  let sent: unknown;
  await page.route("**/api/varieties", (route) => {
    sent = route.request().postDataJSON();
    return route.fulfill({
      status: 201,
      json: { data: variety(30, "무명-7") },
    });
  });
  const dialog = await openVarieties(page);
  await dialog.getByLabel("아직 이름이 없음 (번호 자동)").check();
  await expect(dialog.getByLabel("품종명")).toBeDisabled();
  await dialog.getByRole("button", { name: "등록", exact: true }).click();
  await expect(dialog.getByText("속을 입력해주세요.")).toBeVisible();
  await dialog.getByRole("combobox").first().fill(genus);
  await page.getByRole("option", { name: genus, exact: true }).click();
  await shot(page, "variety-create");
  await dialog.getByRole("button", { name: "등록", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect(sent).toMatchObject({ genus, name: "", unnamed: true });
  await expect(page).toHaveURL(/varietyKeyword=%EB%AC%B4%EB%AA%85-7/);
});

test("naming a numbered variety explains the change or offers a merge", async ({
  page,
}) => {
  const previews: string[] = [];
  await page.route("**/api/varieties/*/merge-preview?**", (route) => {
    const url = new URL(route.request().url());
    previews.push(url.pathname + url.search);
    const side = (id: number, name: string) => ({
      ...variety(id, name),
      orchidGroupCount: 1,
      quantity: 10,
      salesItemCount: 0,
      inboundRecordCount: 0,
      keepable: true,
    });
    return route.fulfill({
      json: {
        data: {
          varieties: [side(9, registered), side(11, "무명-2")],
          genusDiffers: false,
        },
      },
    });
  });
  const dialog = await openVarieties(page);
  await dialog.getByRole("button", { name: "취소", exact: true }).click();
  await expect(
    page.getByRole("cell", { name: "무명-2 이름 미정" }),
  ).toBeVisible();

  await page.getByRole("button", { name: /^필터/ }).click();
  await page.getByLabel("이름", { exact: true }).selectOption("UNNAMED");
  await page.getByRole("button", { name: "필터 적용", exact: true }).click();
  await expect(page).toHaveURL(/varietyName=UNNAMED/);
  await expect(page.getByRole("heading", { name: "무명-2" })).toBeVisible();
  expect(searches.at(-1)!.get("unnamed")).toBe("true");
  await shot(page, "variety-list");

  await page.getByRole("button", { name: "수정", exact: true }).click();
  const edit = page.getByRole("dialog", { name: "품종 수정" });
  const name = edit.getByLabel("품종명");
  await name.fill("새이름");
  await expect(
    edit.getByText(/^저장하면 무명-2는 별칭으로 남습니다\./),
  ).toBeVisible();
  await name.fill("반환테스트 품종");
  await expect(edit.getByText(`${registered}은 이미 있습니다.`)).toBeVisible();
  await expect(
    edit.getByRole("button", { name: "저장", exact: true }),
  ).toBeDisabled();
  await shot(page, "variety-taken");
  await edit.getByRole("button", { name: `${registered}과 합치기` }).click();
  const merge = page.getByRole("dialog", { name: "품종 합치기" });
  await expect(merge.getByLabel(`${registered} 이름으로 남기기`)).toBeChecked();
  expect(previews).toEqual([
    "/api/varieties/9/merge-preview?otherVarietyId=11",
  ]);
  await shot(page, "variety-merge");
  // Leaving the merge goes back to what was being edited.
  await merge.getByRole("button", { name: "취소", exact: true }).click();
  await expect(merge).toHaveCount(0);
  await expect(name).toHaveValue("반환테스트 품종");
});

for (const viewport of [
  { width: 1440, height: 1000 },
  { width: 390, height: 844 },
]) {
  test(`${viewport.width}px: a search for a name only slips use says why it is not listed`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const notice = page.getByText(/전표에서만 쓰는 이름이라/);
    const search = async (keyword: string) => {
      await page.goto(
        `/inventory/variety?varietyKeyword=${encodeURIComponent(keyword)}`,
      );
      await expect(page.getByText(`검색: ${keyword}`)).toBeVisible();
    };
    await search("무명");
    await expect(notice).toHaveText(
      /^이름 없는 꽃을 적는 무명은 .*‘아직 이름이 없음’을 체크해 등록하세요\.$/,
    );
    // A numbered variety is still found below the notice.
    await expect(
      page.getByText("무명-2").filter({ visible: true }).first(),
    ).toBeVisible();
    await shot(page, `notice-nameless-${viewport.width}`);
    await search("혼합");
    await expect(notice).toHaveText(/^여러 품종을 섞어 적는 혼합은 /);
    await expect(
      page.getByText("조건에 맞는 품종이 없습니다.").filter({ visible: true }),
    ).toBeVisible();
    await shot(page, `notice-mixed-${viewport.width}`);
    // The varieties of the genus are still listed below.
    await search(genus);
    await expect(notice).toHaveText(
      /^품종을 모를 때 품종명으로 적는 호접란은 /,
    );
    await expect(
      page.getByText("저녁놀").filter({ visible: true }).first(),
    ).toBeVisible();
    await shot(page, `notice-genus-${viewport.width}`);
    await search("저녁놀");
    await expect(notice).toHaveCount(0);
  });
}

test("a group is registered only under a kept variety", async ({ page }) => {
  await installFarmSelectionFixture(page);
  await page.goto("/orchid-groups");
  await page.getByRole("button", { name: "난 묶음 추가" }).click();
  const field = page.getByRole("combobox", { name: /^품종/ });
  await field.fill("무명");
  await expect(page.getByRole("listbox").getByRole("option")).toHaveText([
    "무명-2 이름 미정호접란",
  ]);
  const guide = page.getByText(
    "이름 없는 꽃을 새로 기르면 품종 관리에서 먼저 등록하세요.",
  );
  await expect(guide).toBeVisible();
  await shot(page, "group-unnamed");
  await field.fill("저녁");
  await expect(guide).toHaveCount(0);
});
