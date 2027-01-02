import type { Route } from "next";
import Link from "next/link";
import {
  operationStatusLabel,
  operationStatusTone,
} from "@/features/work-record";
import { formatShortDate } from "@/shared/lib/dateFormat";
import { StatusBadge } from "@/shared/ui/StatusBadge";
import { DASHBOARD_HREF } from "../../lib/dashboardLinks";
import type { DashboardWork } from "../../model/types";
import { DashboardSection, dashboardTable as t } from "./DashboardSection";

export function DashboardWorkTable({ work }: { work: DashboardWork }) {
  return (
    <DashboardSection
      className="shrink-0 border-t border-border-strong"
      links={[{ href: DASHBOARD_HREF.workRecords, label: "작업 관리" }]}
      note={`진행 ${work.inProgressCount} · 예정 ${work.plannedCount} · 최근 완료 ${formatShortDate(work.latestCompletedWorkDate)}`}
      title="작업"
    >
      {work.recentOperations.length === 0 ? (
        <p className="px-5 py-4 text-sm text-muted-foreground">
          등록된 작업이 없습니다.
        </p>
      ) : (
        <div className="px-5 pb-3">
          <table className={t.table}>
            <thead>
              <tr className="text-left">
                <th className={t.noHead} scope="col">
                  No.
                </th>
                <th className={`${t.head} w-22`} scope="col">
                  작업일
                </th>
                <th className={`${t.head} w-28`} scope="col">
                  작업 유형
                </th>
                <th className={t.head} scope="col">
                  작업명
                </th>
                <th className={`${t.head} w-22`} scope="col">
                  상태
                </th>
              </tr>
            </thead>
            <tbody>
              {work.recentOperations.map((operation, index) => {
                const name = operation.title || operation.workType;
                return (
                  <tr key={operation.id}>
                    <td className={t.no}>{index + 1}</td>
                    <td className={t.cell}>
                      {formatShortDate(operation.workDate)}
                    </td>
                    <td className={t.cell} title={operation.workType}>
                      {operation.workType}
                    </td>
                    <td className={t.cell} title={name}>
                      <Link
                        className={`font-semibold ${t.link}`}
                        href={DASHBOARD_HREF.workRecords as Route}
                      >
                        {name}
                      </Link>
                    </td>
                    <td className={t.cell}>
                      <StatusBadge tone={operationStatusTone(operation.status)}>
                        {operationStatusLabel(operation.status)}
                      </StatusBadge>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </DashboardSection>
  );
}
