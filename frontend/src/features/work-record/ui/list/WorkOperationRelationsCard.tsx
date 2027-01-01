"use client";

import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { formatShortDate } from "@/shared/lib/dateFormat";
import { workOperationScopeLabel } from "../../lib/workOperationDisplay";
import type { WorkOperationRelationSelection } from "../../lib/workOperationRelations";
import { workOperationRelationsQueryOptions } from "../../model/workRecordQueryOptions";
import { WorkStatusBadge } from "../common/WorkStatusBadge";

export function WorkOperationRelationsCard({
  selection,
  selectedId,
  onClose,
  onSelect,
}: {
  selection: WorkOperationRelationSelection;
  selectedId: number | null;
  onClose: () => void;
  onSelect: (operationId: number) => void;
}) {
  const query = useQuery(
    workOperationRelationsQueryOptions(selection.operationId, selection.kind),
  );
  const title =
    selection.kind === "CREATION_BATCH" ? "함께 등록된 작업" : "연관 작업";

  return (
    <section
      className="max-h-64 shrink-0 overflow-hidden rounded-md border border-border bg-white lg:rounded-none lg:border-b-0 lg:border-l-0 lg:border-t-border-strong"
      id="work-operation-relations"
    >
      <header className="flex items-center justify-between px-3 py-0.5 lg:h-9 lg:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <h3 className="shrink-0 text-sm font-semibold">{title}</h3>
          <span className="min-w-0 truncate text-xs text-muted-foreground lg:text-meta">
            {selection.operationTitle}
          </span>
        </div>
        <button
          aria-label={`${title} 닫기`}
          className="rounded p-1 text-muted-foreground hover:bg-panel"
          type="button"
          onClick={onClose}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </header>

      <div className="max-h-48 overflow-auto">
        {query.isPending ? (
          <Message>관련 작업을 불러오는 중입니다.</Message>
        ) : query.isError ? (
          <Message>관련 작업을 불러오지 못했습니다.</Message>
        ) : !query.data.length ? (
          <Message>표시할 관련 작업이 없습니다.</Message>
        ) : (
          <table className="w-full min-w-[44rem] table-fixed text-left text-xs tabular-nums lg:text-sm">
            <thead className="sticky top-0 bg-white text-muted-foreground lg:text-meta">
              <tr>
                <HeaderCell className="w-20">계획일</HeaderCell>
                <HeaderCell>작업명</HeaderCell>
                <HeaderCell className="w-24">작업 유형</HeaderCell>
                <HeaderCell className="w-20">범위</HeaderCell>
                <HeaderCell className="w-20">작업자</HeaderCell>
                <HeaderCell className="w-16 text-right">진행률</HeaderCell>
                <HeaderCell className="w-20">상태</HeaderCell>
              </tr>
            </thead>
            <tbody>
              {query.data.map((operation) => {
                const isReference = operation.id === selection.operationId;
                const isSelected = operation.id === selectedId;
                return (
                  <tr
                    aria-selected={isSelected}
                    className={isSelected ? "bg-accent" : "hover:bg-panel"}
                    key={operation.id}
                  >
                    <Cell>{formatShortDate(operation.plannedStartDate)}</Cell>
                    <Cell>
                      <div className="flex min-w-0 items-center gap-1">
                        {isReference ? (
                          <span className="shrink-0 rounded bg-secondary px-1 py-px text-[9px] font-semibold text-secondary-foreground lg:text-meta">
                            기준
                          </span>
                        ) : null}
                        <button
                          className="min-w-0 flex-1 truncate text-left font-semibold hover:underline"
                          title={operation.title}
                          type="button"
                          onClick={() => onSelect(operation.id)}
                        >
                          {operation.title}
                        </button>
                      </div>
                    </Cell>
                    <Cell>{operation.workType}</Cell>
                    <Cell>{workOperationScopeLabel(operation)}</Cell>
                    <Cell>{operation.worker || "-"}</Cell>
                    <Cell className="text-right">
                      {operation.progress.progressPercent}%
                    </Cell>
                    <Cell>
                      <WorkStatusBadge status={operation.status} />
                    </Cell>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}

function HeaderCell({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <th
      className={`border-b border-border-subtle px-2.5 py-1.5 font-normal lg:px-2 lg:first:pl-4 ${className}`}
    >
      {children}
    </th>
  );
}

function Cell({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <td
      className={`truncate border-b border-border-subtle px-2.5 py-2 lg:px-2 lg:first:pl-4 ${className}`}
    >
      {children}
    </td>
  );
}

function Message({ children }: { children: React.ReactNode }) {
  return (
    <p className="px-4 py-8 text-center text-sm text-muted-foreground">
      {children}
    </p>
  );
}
