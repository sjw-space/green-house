import { fetchApi } from "@/shared/api/client";
import type { DashboardOverview } from "../model/types";

export function getDashboardOverview() {
  return fetchApi<DashboardOverview>("/dashboard/overview");
}
