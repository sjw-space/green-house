"use client";

import { useMemo, type ReactNode } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import type { SalesSlipListItem } from "@/entities/farm/types";
import { formatShortDate } from "@/shared/lib/dateFormat";
import { DataTable, type DataTableToolbar } from "@/shared/ui/DataTable";
import { DataTableCreateButton } from "@/shared/ui/DataTableCreateButton";
import { SalesSlipStatusBadge } from "@/features/sales/ui/common/SalesStatusBadge";
export function SalesSlipList({
  toolbar,
  emptyAction,
  hasAppliedFilters = false,
  currentPage,
  pageSize,
  salesSlips,
  loading,
  selectedSalesSlipId,
  totalPages,
  totalSalesSlips,
  onSelect,
  onCreateSalesSlip,
  onPageChange,
  onPageSizeChange,
}: {
  toolbar?: DataTableToolbar;
  emptyAction?: ReactNode;
  hasAppliedFilters?: boolean;
  currentPage: number;
  pageSize: number;
  salesSlips: SalesSlipListItem[];
  loading: boolean;
  selectedSalesSlipId: number | null;
  totalPages: number;
  totalSalesSlips: number;
  onSelect: (salesSlipId: number) => void;
  onCreateSalesSlip: () => void;
  onPageChange: (pageIndex: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}) {
  const columns = useMemo<ColumnDef<SalesSlipListItem, unknown>[]>(
    () => [
      {
        accessorKey: "saleDate",
        header: "판매일자",
        cell: ({ row }) => formatShortDate(row.original.saleDate),
        size: 80,
        meta: { hideable: false },
      },
      {
        id: "salesType",
        header: "유형",
        size: 54,
        cell: ({ row }) =>
          row.original.salesType === "AUCTION" ? "경매" : "일반",
        meta: { cellClassName: "text-muted-foreground" },
      },
      {
        id: "partnerName",
        header: "거래처",
        cell: ({ row }) => (
          <span className="block truncate" title={row.original.partner.name}>
            {row.original.partner.name}
          </span>
        ),
        size: 160,
        meta: { cellClassName: "font-semibold" },
      },
      {
        accessorKey: "totalAmount",
        header: "총 금액",
        cell: ({ row }) => row.original.totalAmount.toLocaleString(),
        size: 110,
        meta: { align: "right", cellClassName: "whitespace-nowrap" },
      },
      // TODO: 수납 비활성화 — 전표 등록 마무리 후 연결 예정.
      {
        accessorKey: "salesStatus",
        header: "출고·출하",
        cell: ({ row }) => (
          <SalesSlipStatusBadge
            value={row.original.salesStatus}
            salesType={row.original.salesType}
          />
        ),
        size: 100,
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
        <DataTableCreateButton onClick={onCreateSalesSlip}>
          전표 작성
        </DataTableCreateButton>
      }
      columns={columns}
      data={salesSlips}
      emptyMessage="등록된 판매 전표가 없습니다."
      filteredEmptyMessage="조건에 맞는 판매 전표가 없습니다."
      getRowId={(row) => String(row.id)}
      pageIndex={currentPage}
      isLoading={loading}
      pageSize={pageSize}
      pageSizeOptions={[10, 20, 50]}
      selectedRowId={
        selectedSalesSlipId == null ? null : String(selectedSalesSlipId)
      }
      scrollToSelected
      settingsKey={"sales.slips"}
      pageList
      title="전표"
      totalLabel={`${totalSalesSlips.toLocaleString()}건`}
      totalPages={totalPages}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
      onRowClick={(row) => onSelect(row.id)}
      mobileCard={(row) => (
        <>
          <span className="flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate text-base font-bold">
              {row.partner.name}
            </span>
            <SalesSlipStatusBadge
              value={row.salesStatus}
              salesType={row.salesType}
            />
          </span>
          <span className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-sm text-muted-foreground">
              {formatShortDate(row.saleDate)} ·{" "}
              {row.salesType === "AUCTION" ? "경매" : "일반"}
            </span>
            <span className="text-base font-bold">
              {row.totalAmount.toLocaleString()}
              <span className="text-xs font-medium text-muted-foreground">
                {" "}
                원
              </span>
            </span>
          </span>
        </>
      )}
    />
  );
}
