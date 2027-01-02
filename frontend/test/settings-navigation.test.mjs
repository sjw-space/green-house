import assert from "node:assert/strict";
import test from "node:test";
import {
  SETTINGS_NAV_ITEMS,
  isAdminOnlySettingsTab,
  isSettingsTab,
  visibleSettingsTabs,
} from "../src/shared/config/routes/settings.ts";
import { getVisibleNavigation } from "../src/shared/config/visibleNavigation.ts";

const settings = {
  href: "/settings/font",
  sectionHref: "/settings",
  label: "설정",
  icon: null,
  children: SETTINGS_NAV_ITEMS,
};
const lab = {
  href: "/mutation-lab",
  label: "Mutation",
  icon: null,
  developmentOnly: true,
};

test("settings tabs are path routes and operational tabs are admin only", () => {
  assert.deepEqual(
    SETTINGS_NAV_ITEMS.map((item) => item.href),
    [
      "/settings/font",
      "/settings/profile",
      "/settings/notifications",
      "/settings/work-types",
      "/settings/auction-matching",
    ],
  );
  for (const tab of [
    "font",
    "profile",
    "notifications",
    "work-types",
    "auction-matching",
  ])
    assert.equal(isSettingsTab(tab), true);
  for (const tab of ["general", "constructor", "toString"])
    assert.equal(isSettingsTab(tab), false);
  assert.equal(isAdminOnlySettingsTab("font"), false);
  assert.equal(isAdminOnlySettingsTab("profile"), false);
  assert.equal(isAdminOnlySettingsTab("notifications"), false);
  assert.equal(isAdminOnlySettingsTab("work-types"), true);
  assert.equal(isAdminOnlySettingsTab("auction-matching"), true);
});

test("a user opens only the settings they may change", () => {
  assert.deepEqual(
    visibleSettingsTabs({ canManageOperations: false, hasProfile: false }),
    ["font", "notifications"],
  );
  assert.deepEqual(
    visibleSettingsTabs({ canManageOperations: false, hasProfile: true }),
    ["font", "profile", "notifications"],
  );
  assert.deepEqual(
    visibleSettingsTabs({ canManageOperations: true, hasProfile: true }),
    ["font", "profile", "notifications", "work-types", "auction-matching"],
  );
});

test("admins see every settings tab", () => {
  const [item] = getVisibleNavigation([settings], {
    developmentMode: false,
    canManageOperations: true,
    hasProfile: true,
  });
  assert.deepEqual(
    item.children.map((child) => child.tab),
    ["font", "profile", "notifications", "work-types", "auction-matching"],
  );
});

test("workers see the tabs for their own device", () => {
  const [item] = getVisibleNavigation([settings], {
    developmentMode: false,
    canManageOperations: false,
    hasProfile: false,
  });
  assert.deepEqual(
    item.children.map((child) => child.tab),
    ["font", "notifications"],
  );
});

test("the profile tab appears only while a profile is in use", () => {
  const tabs = (hasProfile) =>
    getVisibleNavigation([settings], {
      developmentMode: false,
      canManageOperations: false,
      hasProfile,
    })[0].children.map((child) => child.tab);
  assert.deepEqual(tabs(true), ["font", "profile", "notifications"]);
  assert.deepEqual(tabs(false), ["font", "notifications"]);
});

test("a section left with one tab drops its sub navigation", () => {
  const single = {
    ...settings,
    children: SETTINGS_NAV_ITEMS.filter(
      (child) => child.tab !== "notifications",
    ),
  };
  const [item] = getVisibleNavigation([single], {
    developmentMode: false,
    canManageOperations: false,
    hasProfile: false,
  });
  assert.equal(item.children, undefined);
  assert.equal(item.href, "/settings/font");
  assert.equal(item.sectionHref, "/settings");
});

test("development-only items appear only in development", () => {
  const options = { canManageOperations: true, hasProfile: true };
  assert.equal(
    getVisibleNavigation([lab], { ...options, developmentMode: false }).length,
    0,
  );
  assert.equal(
    getVisibleNavigation([lab], { ...options, developmentMode: true }).length,
    1,
  );
});
