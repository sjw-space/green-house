import {
  ANALYTICS_ROUTE,
  COMMON_ROUTES,
  INVENTORY_NAV_ITEMS,
  INVENTORY_ROUTE,
  SALES_NAV_ITEMS,
  SALES_ROUTE,
  SETTINGS_NAV_ITEMS,
  SETTINGS_ROUTE,
} from "@/shared/config/routes";
import {
  BarChart3,
  ClipboardList,
  Flower2,
  GitBranch,
  Home,
  PackageCheck,
  Settings,
  ShoppingBag,
  Sprout,
  type LucideIcon,
} from "lucide-react";

export type NavigationChild = {
  href: string;
  label: string;
  tab: string;
  /** Shown only to users who may manage operational settings. */
  adminOnly?: boolean;
  /** Shown only while a profile is in use. */
  profileOnly?: boolean;
};

export type NavigationItem = {
  href: string;
  sectionHref?: string;
  /** Where the phone's menu goes instead, when it starts at another screen. */
  phoneHref?: string;
  label: string;
  icon: LucideIcon;
  children?: NavigationChild[];
  developmentOnly?: boolean;
};

export type PageMeta = {
  href: string;
  title: string;
  description: string;
};

export const PAGE_META = [
  {
    href: COMMON_ROUTES.home,
    title: "대시보드",
    description: "농장 운영 현황을 한눈에 확인하세요.",
  },
  {
    href: COMMON_ROUTES.farmStatus,
    title: "농장 현황",
    description: "전체 농장 구조와 묶음 현황을 한눈에 확인하세요.",
  },
  {
    href: COMMON_ROUTES.orchidGroups,
    title: "난 묶음 관리",
    description: "난 묶음의 위치와 상태를 등록하고 관리하세요.",
  },
  {
    href: COMMON_ROUTES.workRecords,
    title: "작업 관리",
    description: "농장 작업을 등록하고 일정과 이력을 관리하세요.",
  },
  {
    href: SALES_ROUTE.root,
    title: "판매 관리",
    description: "판매 내역과 거래 정보를 관리하세요.",
  },
  {
    href: ANALYTICS_ROUTE.root,
    title: "판매 실적",
    description: "기간과 조건을 골라 완료 전표의 판매 실적을 확인하세요.",
  },
  {
    href: INVENTORY_ROUTE.root,
    title: "품종/자재 관리",
    description: "품종과 자재, 비료 정보를 등록하고 관리하세요.",
  },
  {
    href: COMMON_ROUTES.notifications,
    title: "알림",
    description: "알림이 가리키는 대상과 지금 처리 상태를 확인하세요.",
  },
  {
    href: COMMON_ROUTES.mutationLab,
    title: "Mutation 테스트",
    description: "난 묶음 Mutation 원장의 상태 전이와 연결 관계를 확인하세요.",
  },
  {
    href: COMMON_ROUTES.settings,
    title: "설정",
    description: "서비스 설정을 관리하세요.",
  },
] satisfies PageMeta[];

export const NAVIGATION = [
  { href: COMMON_ROUTES.home, label: "대시보드", icon: Home },
  { href: COMMON_ROUTES.farmStatus, label: "농장 현황", icon: Sprout },
  { href: COMMON_ROUTES.orchidGroups, label: "난 묶음 관리", icon: Flower2 },
  {
    href: COMMON_ROUTES.workRecords,
    label: "작업 관리",
    icon: ClipboardList,
  },
  {
    href: SALES_ROUTE.tab("slips"),
    sectionHref: SALES_ROUTE.root,
    label: "판매 관리",
    icon: ShoppingBag,
    children: SALES_NAV_ITEMS,
  },
  { href: ANALYTICS_ROUTE.root, label: "판매 실적", icon: BarChart3 },
  {
    href: INVENTORY_ROUTE.tab("variety"),
    sectionHref: INVENTORY_ROUTE.root,
    label: "품종/자재 관리",
    icon: PackageCheck,
    children: INVENTORY_NAV_ITEMS,
  },
  {
    href: COMMON_ROUTES.mutationLab,
    label: "Mutation 테스트",
    icon: GitBranch,
    developmentOnly: true,
  },
  {
    href: SETTINGS_ROUTE.tab("font"),
    sectionHref: SETTINGS_ROUTE.root,
    phoneHref: SETTINGS_ROUTE.root,
    label: "설정",
    icon: Settings,
    children: SETTINGS_NAV_ITEMS,
  },
] satisfies NavigationItem[];
