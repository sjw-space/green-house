import type { components } from "@/shared/api/generated/openapi";

type Schemas = components["schemas"];

export type SalesPerformance = Schemas["SalesPerformanceResponse"];
export type SalesPerformanceRow = Schemas["SalesPerformanceRow"];
export type SalesPerformanceTotal = Schemas["SalesPerformanceTotal"];
export type VarietyStats = Schemas["VarietySalesStatsResponse"];
export type VarietyPriceWeek = Schemas["VarietyPriceWeek"];
export type VarietyPartnerPrice = Schemas["VarietyPartnerPrice"];
export type VarietyAuctionStats = Schemas["VarietyAuctionStats"];
export type VarietyAuctionSummary = Schemas["VarietyAuctionSummary"];

export type SalesPerformanceFilterOptions = {
  genera: string[];
  varieties: { id: number; name: string; genus: string }[];
  partners: { id: number; name: string }[];
};
