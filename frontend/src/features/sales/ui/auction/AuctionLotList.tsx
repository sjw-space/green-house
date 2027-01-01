import { useMemo, type ReactNode } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import type { AuctionLot } from "@/entities/farm/types";
import { formatShortDate } from "@/shared/lib/dateFormat";
import { DataTable, type DataTableToolbar } from "@/shared/ui/DataTable";
import { auctionReviewLabel } from "../../lib/auctionDisplay";
import {
  AuctionLotReviewBadge,
  AuctionLotStageBadge,
} from "@/features/sales/ui/common/SalesStatusBadge";

export function AuctionLotList({
  toolbar,
  emptyAction,
  hasAppliedFilters = false,
  actions,
  lots,
  loading,
  page,
  pageSize,
  totalElements,
  totalPages,
  selectedId,
  onSelect,
  onPageChange,
  onPageSizeChange,
}: {
  toolbar?: DataTableToolbar;
  emptyAction?: ReactNode;
  hasAppliedFilters?: boolean;
  actions?: ReactNode;
  lots: AuctionLot[];
  loading: boolean;
  page: number;
  pageSize: number;
  totalElements: number;
  totalPages: number;
  selectedId: number | null;
  onSelect: (id: number) => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}) {
  const columns = useMemo<ColumnDef<AuctionLot, unknown>[]>(
    () => [
      {
        accessorKey: "shipmentDate",
        header: "출하일",
        cell: ({ row }) => formatShortDate(row.original.shipmentDate),
        size: 74,
      },
      {
        accessorKey: "auctionMarket",
        header: "경매장",
        size: 108,
      },
      {
        id: "item",
        header: "품종 / 품목",
        cell: ({ row }) => (
          <>
            <strong className="font-semibold">
              {row.original.varietyName}
            </strong>
            <span className="ml-1.5 text-muted-foreground">
              {row.original.itemName}
            </span>
          </>
        ),
        size: 128,
      },
      {
        accessorKey: "shipmentGrade",
        header: "등급",
        cell: ({ row }) => row.original.shipmentGrade || "-",
        size: 42,
      },
      quantityColumn("shippedQuantity", "출하"),
      quantityColumn("soldQuantity", "판매"),
      quantityColumn("waitingQuantity", "대기", true),
      quantityColumn("returnedQuantity", "반환"),
      {
        accessorKey: "latestAuctionDate",
        header: "최근 경매",
        cell: ({ row }) => formatShortDate(row.original.latestAuctionDate),
        size: 74,
      },
      {
        accessorKey: "failedCount",
        header: "유찰",
        cell: ({ row }) => <Count value={row.original.failedCount} />,
        size: 42,
        meta: { align: "right" },
      },
      {
        accessorKey: "stage",
        header: "단계",
        cell: ({ row }) => <AuctionLotStageBadge stage={row.original.stage} />,
        size: 92,
      },
      {
        accessorKey: "totalAmount",
        header: "금액",
        cell: ({ row }) => <Count value={row.original.totalAmount} />,
        size: 84,
        meta: { align: "right", cellClassName: "whitespace-nowrap" },
      },
      {
        id: "openReviews",
        header: "검토",
        cell: ({ row }) => {
          const reviews = row.original.openReviews;
          if (reviews.length === 0) return "-";
          return (
            <span
              className="inline-flex items-center gap-1"
              title={reviews.map(auctionReviewLabel).join(", ")}
            >
              <AuctionLotReviewBadge count={reviews.length} />
            </span>
          );
        },
        size: 90,
      },
    ],
    [],
  );

  return (
    <DataTable
      toolbar={toolbar}
      emptyAction={emptyAction}
      hasAppliedFilters={hasAppliedFilters}
      actions={actions}
      columns={columns}
      data={lots}
      emptyMessage="등록된 출하 품목이 없습니다."
      filteredEmptyMessage="조건에 맞는 출하 품목이 없습니다."
      getRowId={(row) => String(row.id)}
      isLoading={loading}
      pageIndex={page}
      pageSize={pageSize}
      pageSizeOptions={[20, 50, 100]}
      selectedRowId={selectedId == null ? null : String(selectedId)}
      scrollToSelected
      settingsKey="sales.auctionLots"
      pageList
      title="출하 품목"
      totalLabel={`${totalElements.toLocaleString()}건`}
      totalPages={totalPages}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
      onRowClick={(row) => onSelect(row.id)}
      mobileCard={(row) => (
        <>
          <span className="flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate text-base font-bold">
              {row.varietyName}
              <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                {row.itemName}
              </span>
            </span>
            {row.openReviews.length > 0 ? (
              <AuctionLotReviewBadge count={row.openReviews.length} />
            ) : null}
            <AuctionLotStageBadge stage={row.stage} />
          </span>
          <span className="mt-1 block truncate text-sm text-muted-foreground">
            {formatShortDate(row.shipmentDate)} · {row.auctionMarket}
            {row.shipmentGrade ? ` · ${row.shipmentGrade}` : ""}
          </span>
          <span className="mt-1.5 flex items-baseline justify-between gap-2 text-sm">
            <span className="min-w-0 text-foreground-subtle">
              <span className="whitespace-nowrap">
                출하 {row.shippedQuantity.toLocaleString()} ·
              </span>{" "}
              <span className="whitespace-nowrap">
                판매 {row.soldQuantity.toLocaleString()} ·
              </span>{" "}
              <span className="whitespace-nowrap">
                <span
                  className={
                    row.waitingQuantity > 0 ? "font-semibold text-info" : ""
                  }
                >
                  대기 {row.waitingQuantity.toLocaleString()}
                </span>{" "}
                ·
              </span>{" "}
              <span className="whitespace-nowrap">
                반환 {row.returnedQuantity.toLocaleString()}
              </span>
            </span>
            <span className="shrink-0 font-bold">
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

/** Zero stays quiet so the figures that say something stand out. */
function Count({
  value,
  remaining = false,
}: {
  value: number;
  remaining?: boolean;
}) {
  return (
    <span
      className={
        value === 0
          ? "text-muted-foreground"
          : remaining
            ? "font-semibold text-info"
            : ""
      }
    >
      {value.toLocaleString()}
    </span>
  );
}

function quantityColumn(
  key:
    | "shippedQuantity"
    | "soldQuantity"
    | "waitingQuantity"
    | "returnedQuantity",
  header: string,
  remaining = false,
): ColumnDef<AuctionLot, unknown> {
  return {
    accessorKey: key,
    header,
    size: 42,
    cell: ({ row }) => {
      return <Count value={row.original[key]} remaining={remaining} />;
    },
    meta: { align: "right" },
  };
}
