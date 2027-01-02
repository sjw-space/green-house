import { test, expect } from "@playwright/test";
import {
  installFarmSelectionFixture,
  selectionGroups,
} from "./farm-selection-fixture";
import { openSlipForm } from "./slip-form";

test.beforeEach(async ({ request, context, page }) => {
  await request.post("http://127.0.0.1:14100/__control", {
    data: { reset: true, allocationSeed: true },
  });
  await context.addCookies([
    {
      name: "JSESSIONID",
      value: "isolated-ui-fixture",
      url: "http://127.0.0.1:13100",
    },
  ]);
  await installFarmSelectionFixture(page);
});

test("house cards move the shared layout and search moves to the first matching house", async ({
  page,
}) => {
  const send = (data: unknown) => ({ json: { success: true, data } });
  const houses = [1, 2, 3].map((houseNumber) => ({
    id: houseNumber,
    number: houseNumber,
    // The third house has more beds than fit side by side.
    physicalBeds: (houseNumber === 3 ? [1, 2, 3, 4] : [1, 2, 3]).map(
      (bedNumber) => {
        const id = houseNumber * 10 + bedNumber;
        const zoneId = id * 10;
        const group =
          bedNumber === 1
            ? [
                {
                  ...selectionGroups[0],
                  id: houseNumber * 100,
                  houseId: houseNumber,
                  houseNumber,
                  physicalBedNumber: bedNumber,
                  bedZoneId: zoneId,
                  varietyName:
                    houseNumber === 1
                      ? "첫번째 품종"
                      : `검색 대상 ${houseNumber === 2 ? "A" : "B"}`,
                },
              ]
            : [];
        return {
          id,
          houseId: houseNumber,
          houseNumber,
          number: bedNumber,
          positionUnitCount: 10,
          bedZones: [
            {
              id: zoneId,
              name: "앞",
              side: "LEFT",
              active: true,
              orchidGroups: group,
            },
          ],
        };
      },
    ),
  }));
  const beds = houses.flatMap((house) => house.physicalBeds);
  const groups = beds.flatMap((bed) =>
    bed.bedZones.flatMap((zone) => zone.orchidGroups),
  );
  const bedOrder = beds.map((bed) => ({
    id: bed.id,
    houseId: bed.houseId,
    houseNumber: bed.houseNumber,
    number: bed.number,
  }));
  await page.route("**/api/houses", (route) => route.fulfill(send(houses)));
  await page.route("**/api/sales/orchid-groups/search**", (route) =>
    route.fulfill(
      send(
        groups.map((group) => ({
          ...group,
          reservedQuantity: 0,
          availableQuantity: group.quantity,
        })),
      ),
    ),
  );
  await page.route("**/api/farm-status/orchid-management/bed-order", (route) =>
    route.fulfill(send(bedOrder)),
  );
  await page.route("**/api/farm-status/orchid-management?**", (route) => {
    const startBedId = Number(
      new URL(route.request().url()).searchParams.get("startBedId"),
    );
    const startIndex = Math.max(
      0,
      beds.findIndex((bed) => bed.id === startBedId),
    );
    return route.fulfill(
      send({
        beds: beds.slice(startIndex, startIndex + 3),
        bedOrder,
        totalBeds: beds.length,
      }),
    );
  });

  await page.goto("/sales/slips");
  await openSlipForm(page);
  await page.getByRole("button", { name: "난 묶음 선택", exact: true }).click();
  const dialog = page.getByRole("dialog", {
    name: "난 묶음 선택",
    exact: true,
  });
  await expect(
    dialog.getByRole("textbox", { name: "난 묶음 검색" }),
  ).toHaveAttribute("placeholder", "위치 또는 품종 검색");
  const house = (number: number) =>
    dialog.getByRole("button", { name: `${number}동 배치 보기` });
  await expect(house(1)).toHaveAttribute("aria-current", "true");
  // Nothing to step through while every bed of the house is in sight.
  const nextBeds = dialog.getByRole("button", { name: "다음 다이" });
  await expect(nextBeds).toHaveCount(0);
  await house(3).click();
  await expect(house(3)).toHaveAttribute("aria-current", "true");
  await expect(dialog.getByText("4개 중 1–3다이")).toBeVisible();
  await expect(nextBeds).toBeEnabled();
  await expect(dialog.getByText("0묶음 0분", { exact: true })).toBeVisible();
  await dialog.getByRole("checkbox", { name: "1동 전체" }).check();
  await expect(house(1)).toHaveAttribute("aria-current", "true");

  const search = dialog.getByRole("textbox", { name: "난 묶음 검색" });
  await search.fill("검색 대상");
  await expect(house(2)).toHaveAttribute("aria-current", "true");
  await house(3).click();
  await expect(house(3)).toHaveAttribute("aria-current", "true");
  await search.fill("검색 대상 A");
  await expect(house(2)).toHaveAttribute("aria-current", "true");

  // The search stays where it is when it finds nothing, and so do the buttons beside it.
  const place = await search.boundingBox();
  await search.fill("없는 품종");
  await expect(dialog.getByText("검색 결과가 없습니다.")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "다음 동" })).toBeDisabled();
  expect(await search.boundingBox()).toEqual(place);
  await search.fill("");
  await expect(house(1)).toBeVisible();
  expect(await search.boundingBox()).toEqual(place);
});

test("sales creates variety-grouped items from a mixed selection and keeps the parent form", async ({
  page,
}) => {
  await page.route("**/api/sales/orchid-groups/search**", (route) =>
    route.fulfill({
      json: {
        success: true,
        data: selectionGroups.slice(0, 3).map((group) => ({
          ...group,
          reservedQuantity: group.id === 99 ? 20 : 0,
          availableQuantity: group.id === 99 ? 80 : group.quantity,
        })),
      },
    }),
  );
  await page.goto("/sales/slips");
  const form = await openSlipForm(page);
  const opener = form.getByRole("button", {
    name: "난 묶음 선택",
    exact: true,
  });
  await opener.first().click();
  const dialog = page.getByRole("dialog", {
    name: "난 묶음 선택",
    exact: true,
  });
  await expect(
    dialog.getByRole("button", { name: /수납 테스트 품종 80분/ }).first(),
  ).toBeVisible();
  await expect(dialog.getByRole("button", { name: /7칸 수납/ })).toHaveCount(0);
  await dialog
    .getByRole("button", { name: /수납 테스트 품종 80분/ })
    .first()
    .click();
  await dialog
    .getByRole("button", { name: /다른 품종/ })
    .first()
    .click();
  await dialog
    .getByRole("button", { name: /수납 테스트 품종 50분/ })
    .first()
    .click();
  await expect(dialog.getByText("3묶음 230분", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "대상 확정", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(opener).toHaveCount(1);
  await expect(
    form.getByTitle("다른 품종 / 호접란", { exact: true }),
  ).toBeVisible();
  const variety = form.getByRole("rowgroup", {
    name: "수납 테스트 품종 / 호접란 품목",
  });
  await expect(variety).toHaveCount(1);
  await variety.getByRole("button", { name: "줄 추가" }).click();
  await expect(variety.locator("[data-sales-item-index]")).toHaveCount(2);
  const first = form.locator('[data-sales-item-index="0"]');
  const second = form.locator('[data-sales-item-index="1"]');
  const other = form.locator('[data-sales-item-index="2"]');
  const firstGroups = form.locator('[data-sales-allocation="0"]');
  const secondGroups = form.locator('[data-sales-allocation="1"]');
  await first.getByRole("spinbutton", { name: "수량", exact: true }).fill("90");
  await second
    .getByRole("spinbutton", { name: "수량", exact: true })
    .fill("40");
  await other.getByRole("spinbutton", { name: "수량", exact: true }).fill("30");
  await first.getByRole("button", { name: /^재고 배분 내역/ }).click();
  await second.getByRole("button", { name: /^재고 배분 내역/ }).click();
  await expect(
    firstGroups.getByRole("spinbutton", { name: "배분 수량" }).nth(0),
  ).toHaveValue("55");
  await expect(
    firstGroups.getByRole("spinbutton", { name: "배분 수량" }).nth(1),
  ).toHaveValue("35");
  await expect(
    secondGroups.getByRole("spinbutton", { name: "배분 수량" }).nth(0),
  ).toHaveValue("25");
  await expect(
    secondGroups.getByRole("spinbutton", { name: "배분 수량" }).nth(1),
  ).toHaveValue("15");
  await firstGroups
    .getByRole("spinbutton", { name: "배분 수량" })
    .nth(0)
    .fill("50");
  await firstGroups
    .getByRole("spinbutton", { name: "배분 수량" })
    .nth(1)
    .fill("40");
  await expect(
    secondGroups.getByRole("spinbutton", { name: "배분 수량" }).nth(0),
  ).toHaveValue("30");
  await expect(
    secondGroups.getByRole("spinbutton", { name: "배분 수량" }).nth(1),
  ).toHaveValue("10");
  await firstGroups
    .getByRole("button", { name: "자동 배분", exact: true })
    .click();
  await expect(
    firstGroups.getByRole("spinbutton", { name: "배분 수량" }).nth(0),
  ).toHaveValue("55");
  await opener.click();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(form).toBeVisible();
  await expect(opener).toBeFocused();
  await first.getByRole("button", { name: "품목 제거" }).click();
  await expect(variety.locator("[data-sales-item-index]")).toHaveCount(1);
  // The line that was open stays open under its new number.
  await expect(firstGroups).toHaveCount(2);
  await expect(
    first.getByRole("spinbutton", { name: "수량", exact: true }),
  ).toHaveValue("40");

  // The window keeps the same line for phones, hidden.
  const shown = (text: string) =>
    form.getByText(text, { exact: true }).filter({ visible: true });
  await expect(shown("2건 · 70분")).toBeVisible();
  await second.getByRole("button", { name: "품목 제거" }).click();
  await expect(form.getByTitle("다른 품종 / 호접란")).toHaveCount(0);
  for (const left of [1, 0]) {
    await firstGroups
      .getByRole("button", { name: /난 묶음 빼기$/ })
      .first()
      .click();
    await expect(firstGroups).toHaveCount(left);
  }
  await expect(
    shown("거래처와 난 묶음을 고르면 저장할 수 있습니다."),
  ).toBeVisible();
  await expect(
    form.getByRole("button", { name: "판매 전표 저장" }),
  ).toBeDisabled();
});

test("work keeps manual multi-selection and user-group selection in the shared dialog", async ({
  page,
}) => {
  const send = (data: unknown) => ({ json: { success: true, data } });
  await page.route("**/api/work-types", (route) =>
    route.fulfill(
      send([
        {
          id: 1,
          code: "MEMO",
          name: "메모",
          template: "MEMO",
          defaultType: true,
          systemType: false,
          active: true,
          sortOrder: 1,
          settingsEditable: true,
          registrationModes: ["PLAN", "RECORD"],
          workflow: "GENERIC",
          targetSource: "ORCHID_GROUP",
        },
        {
          id: 2,
          code: "DISCARD",
          name: "폐기",
          template: "DISCARD",
          defaultType: true,
          systemType: false,
          active: true,
          sortOrder: 2,
          settingsEditable: true,
          registrationModes: ["PLAN", "RECORD"],
          workflow: "DISCARD",
          targetSource: "ORCHID_GROUP",
        },
      ]),
    ),
  );
  await page.route("**/api/orchid-groups/derived-groups", (route) =>
    route.fulfill(
      send([
        {
          groupKey: "fixture-auto",
          varietyName: "수납 테스트 품종",
          ageYear: 1,
          potSize: "3호",
          orchidGroupCount: 2,
          totalQuantity: 150,
        },
      ]),
    ),
  );
  await page.route(
    "**/api/orchid-groups/derived-groups/fixture-auto/members",
    (route) => route.fulfill(send(selectionGroups.slice(0, 2))),
  );
  await page.route("**/api/orchid-group-collections", (route) =>
    route.fulfill(
      send([
        {
          id: 1,
          name: "선택 테스트 그룹",
          status: "ACTIVE",
          orchidGroupCount: 2,
          totalQuantity: 150,
          members: [{ orchidGroupId: 99 }, { orchidGroupId: 100 }],
        },
      ]),
    ),
  );
  let previews = 0;
  await page.route("**/api/work-operations/target-preview", (route) => {
    previews += 1;
    if (previews === 1) return route.fulfill({ status: 500, json: {} });
    const { sourceScopeType, sourceOrchidGroupIds } = route
      .request()
      .postDataJSON();
    const groups =
      sourceScopeType === "FARM"
        ? selectionGroups
        : sourceScopeType === "MANUAL_SELECTION"
          ? selectionGroups.filter(({ id }) =>
              sourceOrchidGroupIds.includes(id),
            )
          : selectionGroups.slice(0, 2);
    return route.fulfill(
      send({
        orchidGroupCount: groups.length,
        totalQuantity: groups.reduce((sum, { quantity }) => sum + quantity, 0),
        targets: groups.map((group) => ({
          id: null,
          orchidGroupId: group.id,
          varietyName: group.varietyName,
          quantitySnapshot: group.quantity,
          ageYearSnapshot: group.ageYear,
          potSizeSnapshot: group.potSize,
          locationSnapshot: group,
          resultOrchidGroupIds: [],
          availableActions: [],
        })),
      }),
    );
  });
  await page.goto("/work-records");
  await expect(async () => {
    await page.getByRole("button", { name: "작업 등록", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "대상 선택", exact: true }),
    ).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 15000 });
  const opener = page.getByRole("button", {
    name: "대상 선택",
    exact: true,
  });
  await opener.first().click();
  const dialog = page.getByRole("dialog", {
    name: "작업 대상 선택",
    exact: true,
  });
  await dialog
    .getByRole("button", { name: /수납 테스트 품종 100분/ })
    .first()
    .click();
  await dialog
    .getByRole("button", { name: /다른 품종 100분/ })
    .first()
    .click();
  await expect(dialog.getByText("2묶음 200분", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "대상 확정", exact: true }).click();
  const form = page.getByRole("dialog", { name: "작업 등록", exact: true });
  const targets = form.getByRole("region", { name: "작업 대상", exact: true });
  // Nothing can be saved until the targets are there to be seen.
  const save = form.getByRole("button", { name: "메모 기록 저장" });
  await expect(targets.getByText("대상을 불러오지 못했습니다.")).toBeVisible();
  await expect(save).toBeDisabled();
  await targets.getByRole("button", { name: "다시 불러오기" }).click();
  await expect(targets.getByRole("status")).toHaveText("2묶음 · 200분");
  await expect(save).toBeEnabled();
  await opener.first().click();
  await dialog
    .getByRole("button", { name: "선택 초기화", exact: true })
    .click();
  await dialog
    .getByRole("textbox", { name: "난 묶음 검색", exact: true })
    .fill("선택 테스트 그룹");
  await dialog
    .getByRole("checkbox", {
      name: "선택 테스트 그룹 사용자 그룹",
      exact: true,
    })
    .click();
  await expect(dialog.getByText("2묶음 150분", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "대상 확정", exact: true }).click();
  await expect(targets.getByRole("status")).toHaveText(
    "선택 테스트 그룹 · 2묶음 · 150분",
  );
  // The targets stay when the work type changes, with the one that was left out.
  const types = form.getByRole("group", { name: "작업 유형", exact: true });
  await targets.getByRole("checkbox").first().uncheck();
  const kept = await targets.getByRole("status").innerText();
  expect(kept).toContain("선택 테스트 그룹 · 1묶음");
  await types.getByRole("button", { name: "폐기", exact: true }).click();
  await expect(targets.getByRole("status")).toHaveText(kept);
  await expect(targets.getByRole("checkbox").first()).not.toBeChecked();
  await expect(
    form.getByRole("button", { name: "다음: 결과 입력", exact: true }),
  ).toBeEnabled();
  await types.getByRole("button", { name: "메모", exact: true }).click();
  await expect(targets.getByRole("status")).toHaveText(kept);
  await expect(
    form.getByRole("textbox", { name: "작업명", exact: true }),
  ).toHaveValue("선택 테스트 그룹 메모");
  // The whole farm is not for a type that changes the groups, and is back with the next type.
  await targets.getByRole("button", { name: "농장 전체", exact: true }).click();
  await expect(targets.getByRole("status")).toContainText("농장 전체 · ");
  await types.getByRole("button", { name: "폐기", exact: true }).click();
  await expect(targets.getByText(/농장 전체를 한 번에 고를 수/)).toBeVisible();
  await expect(
    form.getByRole("button", { name: "다음: 결과 입력", exact: true }),
  ).toBeDisabled();
  await types.getByRole("button", { name: "메모", exact: true }).click();
  await expect(targets.getByRole("status")).toContainText("농장 전체 · ");
  await opener.first().click();
  await dialog
    .getByRole("textbox", { name: "난 묶음 검색", exact: true })
    .fill("수납 테스트 품종");
  await dialog
    .getByRole("checkbox", { name: "수납 테스트 품종 자동 그룹", exact: true })
    .click();
  await expect(dialog.getByText("2묶음 150분", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "대상 확정", exact: true }).click();
  await expect(targets.getByRole("status")).toHaveText(
    "수납 테스트 품종 · 2묶음 · 150분",
  );
});
