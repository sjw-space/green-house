import { getDashboardOverview } from "./api/dashboardApi";
import { DashboardView } from "./ui/DashboardView";

export async function DashboardPage() {
  return <DashboardView overview={await getDashboardOverview()} />;
}
