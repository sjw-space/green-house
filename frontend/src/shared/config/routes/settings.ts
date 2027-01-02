export const SETTINGS_TABS = {
  font: {
    label: "글자 크기",
    adminOnly: false,
    profileOnly: false,
  },
  profile: {
    label: "프로필",
    adminOnly: false,
    profileOnly: true,
  },
  notifications: {
    label: "휴대폰 알림",
    adminOnly: false,
    profileOnly: false,
  },
  "work-types": {
    label: "작업 유형",
    adminOnly: true,
    profileOnly: false,
  },
  "auction-matching": {
    label: "경매 매칭 규칙",
    adminOnly: true,
    profileOnly: false,
  },
} as const;

export type SettingsTab = keyof typeof SETTINGS_TABS;

export const SETTINGS_ROUTE = {
  root: "/settings",
  tab: (tab: SettingsTab) => `/settings/${tab}` as const,
} as const;

export const DEFAULT_SETTINGS_TAB: SettingsTab = "font";

export function isSettingsTab(value: string): value is SettingsTab {
  return Object.hasOwn(SETTINGS_TABS, value);
}

/** Tabs whose APIs are ADMIN only; the server still enforces the permission. */
export function isAdminOnlySettingsTab(tab: SettingsTab) {
  return SETTINGS_TABS[tab].adminOnly;
}

export const SETTINGS_NAV_ITEMS = Object.entries(SETTINGS_TABS).map(
  ([tab, config]) => ({
    tab: tab as SettingsTab,
    label: config.label,
    href: SETTINGS_ROUTE.tab(tab as SettingsTab),
    adminOnly: config.adminOnly,
    profileOnly: config.profileOnly,
  }),
);

/** The settings a user may open, in order. */
export function visibleSettingsTabs(user: {
  canManageOperations: boolean;
  hasProfile: boolean;
}): SettingsTab[] {
  return SETTINGS_NAV_ITEMS.filter(
    (item) =>
      (!item.adminOnly || user.canManageOperations) &&
      (!item.profileOnly || user.hasProfile),
  ).map((item) => item.tab);
}
