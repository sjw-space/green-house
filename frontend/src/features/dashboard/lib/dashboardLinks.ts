import type { Route } from "next";
import { COMMON_ROUTES, salesHref } from "@/shared/config/routes";
import type { DashboardAttentionType } from "../model/types";

export const ATTENTION_HREF: Record<DashboardAttentionType, string> = {
  ABNORMAL_ORCHID_GROUPS: COMMON_ROUTES.farmStatus,
  AUCTION_REVIEW_REQUIRED: salesHref("auction", { reviewOnly: "true" }),
  WARNING_ORCHID_GROUPS: COMMON_ROUTES.farmStatus,
  AUCTION_RETURN_PENDING: salesHref("auction", { returnOnly: "true" }),
  DRAFT_SALES_SLIPS: salesHref("slips", { salesStatus: "작성중" }),
  OPEN_WORK_OPERATIONS: COMMON_ROUTES.workRecords,
};

/** Name of the screen each item opens. */
export const ATTENTION_SCREEN: Record<DashboardAttentionType, string> = {
  ABNORMAL_ORCHID_GROUPS: "농장 현황",
  AUCTION_REVIEW_REQUIRED: "경매 관리",
  WARNING_ORCHID_GROUPS: "농장 현황",
  AUCTION_RETURN_PENDING: "경매 관리",
  DRAFT_SALES_SLIPS: "판매 전표",
  OPEN_WORK_OPERATIONS: "작업 관리",
};

export function houseHref(firstPhysicalBedId: number | null) {
  return (
    firstPhysicalBedId == null
      ? COMMON_ROUTES.farmStatus
      : `${COMMON_ROUTES.orchidGroups}?startBedId=${firstPhysicalBedId}&bedCount=3`
  ) as Route;
}

export const DASHBOARD_HREF = {
  farmStatus: COMMON_ROUTES.farmStatus,
  workRecords: COMMON_ROUTES.workRecords,
  salesSlips: salesHref("slips"),
  auction: salesHref("auction"),
  auctionWaiting: salesHref("auction", { waitingOnly: "true" }),
} as const;
