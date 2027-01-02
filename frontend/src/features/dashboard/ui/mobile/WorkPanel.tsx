import Link from "next/link";
import type { Route } from "next";
import { operationStatusLabel } from "@/features/work-record";
import { DASHBOARD_HREF } from "../../lib/dashboardLinks";
import { shortDate } from "../../lib/dashboardView";
import type {
  DashboardWork,
  DashboardWorkOperationStatus,
} from "../../model/types";
import { DashboardPanel } from "./DashboardPanel";

function statusClass(status: DashboardWorkOperationStatus) {
  if (status === "IN_PROGRESS" || status === "PAUSED") {
    return "bg-[#dbe8fb] text-[#1a4f9c]";
  }
  if (status === "COMPLETED") return "bg-[#e4f2e8] text-[#1d6b37]";
  return "bg-[#eef1ef] text-[#56635a]";
}

export function WorkPanel({ work }: { work: DashboardWork }) {
  return (
    <DashboardPanel
      className="overflow-hidden"
      href={DASHBOARD_HREF.workRecords}
      linkLabel="작업 관리"
      subtitle={`진행 ${work.inProgressCount} · 예정 ${work.plannedCount} · 최근 완료 ${shortDate(work.latestCompletedWorkDate)}`}
      title="작업"
    >
      {work.recentOperations.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted-foreground">
          등록된 작업이 없습니다.
        </p>
      ) : (
        <div className="min-h-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#f8faf8] text-left text-xs text-muted-foreground">
              <tr>
                <th
                  className="w-[15%] px-2 py-2 font-medium whitespace-nowrap"
                  scope="col"
                >
                  작업일
                </th>
                <th className="px-2 py-2 font-medium" scope="col">
                  작업명
                </th>
                <th
                  className="w-[22%] px-2 py-2 font-medium whitespace-nowrap"
                  scope="col"
                >
                  상태
                </th>
              </tr>
            </thead>
            <tbody>
              {work.recentOperations.map((operation) => (
                <tr
                  key={operation.id}
                  className="border-b border-border-subtle last:border-b-0"
                >
                  <td className="px-2 py-1.5 whitespace-nowrap">
                    {shortDate(operation.workDate)}
                  </td>
                  <th
                    className="max-w-0 truncate px-2 py-1.5 text-left font-medium"
                    scope="row"
                  >
                    <Link
                      className="text-primary hover:underline"
                      href={DASHBOARD_HREF.workRecords as Route}
                    >
                      {operation.title || operation.workType}
                    </Link>
                  </th>
                  <td className="px-2 py-1.5">
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-xs font-bold whitespace-nowrap ${statusClass(operation.status)}`}
                    >
                      {operationStatusLabel(operation.status)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DashboardPanel>
  );
}
