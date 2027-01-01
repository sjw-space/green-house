"use client";

import { useMemo, type ReactNode } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import type { Page } from "@/shared/api/page";
import { formatShortDate } from "@/shared/lib/dateFormat";
import { DataTable, type DataTableToolbar } from "@/shared/ui/DataTable";
import { DataTableCreateButton } from "@/shared/ui/DataTableCreateButton";
import { StatusBadge } from "@/shared/ui/StatusBadge";
import type { InboundRecord } from "../../model/types";
import {
  INBOUND_STATUS_LABELS,
  INBOUND_TYPE_LABELS,
  inboundStatusTone,
} from "../../lib/inboundUi";

export function InboundList({
  toolbar,
  emptyAction,
  hasAppliedFilters = false,
  pageData,
  loading,
  selectedId,
  onSelect,
  onOpenCreate,
  onPageChange,
  onPageSizeChange,
}: {
  toolbar?: DataTableToolbar;
  emptyAction?: ReactNode;
  hasAppliedFilters?: boolean;
  pageData: Page<InboundRecord>;
  loading: boolean;
  selectedId?: number;
  onSelect: (id: number) => void;
  onOpenCreate: () => void;
  onPageChange: (pageIndex: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}) {
  const columns = useMemo<ColumnDef<InboundRecord, unknown>[]>(
    () => [
      {
        accessorKey: "inboundDate",
        header: "입고일",
        cell: ({ row }) => formatShortDate(row.original.inboundDate),
        size: 74,
      },
      {
        accessorKey: "inboundType",
        header: "유형",
        cell: ({ row }) => INBOUND_TYPE_LABELS[row.original.inboundType],
        size: 88,
      },
      {
        accessorKey: "varietyName",
        header: "품종명",
        size: 128,
        meta: { cellClassName: "font-semibold" },
      },
      {
        accessorKey: "estimatedQuantity",
        header: "예상",
        cell: ({ row }) =>
          row.original.estimatedQuantity?.toLocaleString() ?? "-",
        size: 56,
        meta: { align: "right" },
      },
      {
        id: "placedQuantity",
        header: "배치 수량",
        cell: ({ row }) =>
          row.original.createdOrchidGroups.length
            ? row.original.createdOrchidGroups
                .reduce((sum, group) => sum + group.quantity, 0)
                .toLocaleString()
            : "-",
        size: 72,
        meta: { align: "right" },
      },
      {
        id: "locations",
        header: "배치 위치",
        cell: ({ row }) => <LocationCell record={row.original} />,
        size: 138,
      },
      {
        accessorKey: "status",
        header: "상태",
        cell: ({ row }) => (
          <StatusBadge tone={inboundStatusTone(row.original.status)}>
            {INBOUND_STATUS_LABELS[row.original.status]}
          </StatusBadge>
        ),
        size: 100,
      },
      {
        accessorKey: "pottingDueDate",
        header: "예정일",
        cell: ({ row }) => formatShortDate(row.original.pottingDueDate),
        size: 74,
      },
      {
        accessorKey: "pottingDate",
        header: "포트 작업일",
        cell: ({ row }) =>
          row.original.inboundType === "FLASK_SEEDLING"
            ? formatShortDate(row.original.pottingDate)
            : "-",
        size: 82,
      },
    ],
    [],
  );

  return (
    <DataTable
      toolbar={toolbar}
      emptyAction={emptyAction}
      hasAppliedFilters={hasAppliedFilters}
      actions={
        <DataTableCreateButton onClick={onOpenCreate}>
          새 입고 등록
        </DataTableCreateButton>
      }
      columns={columns}
      data={pageData.content}
      emptyMessage="등록된 입고 기록이 없습니다."
      filteredEmptyMessage="조건에 맞는 입고 기록이 없습니다."
      getRowId={(row) => String(row.id)}
      isLoading={loading}
      pageIndex={pageData.page}
      pageSize={pageData.size}
      pageSizeOptions={[10, 20, 50]}
      selectedRowId={selectedId == null ? null : String(selectedId)}
      settingsKey="inventory.inboundRecords"
      pageList
      title="입고"
      totalLabel={`${pageData.totalElements.toLocaleString()}건`}
      totalPages={pageData.totalPages}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
      onRowClick={(row) => onSelect(row.id)}
      mobileCard={(row) => (
        <>
          <span className="flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate text-base font-bold">
              {row.varietyName}
            </span>
            <StatusBadge tone={inboundStatusTone(row.status)}>
              {INBOUND_STATUS_LABELS[row.status]}
            </StatusBadge>
          </span>
          <span className="mt-1 block truncate text-sm text-muted-foreground">
            {formatShortDate(row.inboundDate)} ·{" "}
            {INBOUND_TYPE_LABELS[row.inboundType]}
          </span>
          <span className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
            <span className="min-w-0 break-keep text-foreground-subtle">
              {inboundLocation(row) ?? "배치 전"}
            </span>
            <span className="ml-auto shrink-0 font-bold tabular-nums">
              {row.createdOrchidGroups.length > 0
                ? `배치 ${row.placedQuantity.toLocaleString()}분`
                : null}
              {row.estimatedQuantity != null ? (
                <span className="ml-1 text-xs font-medium text-muted-foreground">
                  예상 {row.estimatedQuantity.toLocaleString()}분
                </span>
              ) : null}
            </span>
          </span>
        </>
      )}
    />
  );
}

function placedLocations(row: InboundRecord) {
  return [...new Set(row.createdOrchidGroups.map((group) => group.location))];
}

/** One place and how many more: the detail lists them all. */
function LocationCell({ record }: { record: InboundRecord }) {
  const all = inboundLocation(record);
  const [first, ...rest] = placedLocations(record);
  return (
    <span title={all ?? undefined}>
      {rest.length > 0 ? `${first} 외 ${rest.length}` : (all ?? "-")}
    </span>
  );
}

function inboundLocation(row: InboundRecord) {
  const locations = placedLocations(row);
  return locations.length ? locations.join(", ") : row.tempLocation;
}
