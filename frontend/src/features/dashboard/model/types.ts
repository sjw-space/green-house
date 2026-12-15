import type { components } from "@/shared/api/generated/openapi";

type Schemas = components["schemas"];

export type DashboardAttentionType = NonNullable<
  Schemas["DashboardAttentionResponse"]["type"]
>;

export type DashboardAttentionSeverity = NonNullable<
  Schemas["DashboardAttentionResponse"]["severity"]
>;

export type DashboardWorkOperationStatus = NonNullable<
  Schemas["DashboardWorkOperationResponse"]["status"]
>;

export type DashboardAttention = {
  type: DashboardAttentionType;
  severity: DashboardAttentionSeverity;
  count: number;
};

export type DashboardFarm = {
  houseCount: number;
  physicalBedCount: number;
  bedZoneCount: number;
  orchidGroupCount: number;
  totalQuantity: number;
  normalGroupCount: number;
  warningGroupCount: number;
  abnormalGroupCount: number;
};

export type DashboardHouse = {
  houseId: number;
  houseNumber: number;
  houseName: string;
  firstPhysicalBedId: number | null;
  orchidGroupCount: number;
  warningGroupCount: number;
  abnormalGroupCount: number;
};

export type DashboardSales = {
  completedSlipCount: number;
  salesAmount: number;
  draftSlipCount: number;
  unpaidSlipCount: number;
  unpaidAmount: number;
};

export type DashboardAuction = {
  waitingQuantity: number;
  reviewRequiredLotCount: number;
  returnPendingLotCount: number;
};

export type DashboardWorkOperation = {
  id: number;
  workDate: string;
  workType: string;
  title: string | null;
  status: DashboardWorkOperationStatus;
};

export type DashboardWork = {
  inProgressCount: number;
  plannedCount: number;
  latestCompletedWorkDate: string | null;
  recentOperations: DashboardWorkOperation[];
};

export type DashboardOverview = {
  businessDate: string;
  periodFrom: string;
  periodTo: string;
  attention: DashboardAttention[];
  farm: DashboardFarm;
  houses: DashboardHouse[];
  sales: DashboardSales;
  auction: DashboardAuction;
  work: DashboardWork;
};

export type DashboardTone = "critical" | "warning" | "info" | "muted";
