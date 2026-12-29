import { useSalesSlipItemView } from "./SalesSlipPhotoPreview";
import type { DirectPricePortion } from "../../api/directChangeTypes";
import { useDirectSaleChangeActions } from "./DirectSaleChangeActions";
import { useRef, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import {
  AuctionLotStageBadge,
  SalesSlipStatusBadge,
} from "../common/SalesStatusBadge";
import type { ColumnDef } from "@tanstack/react-table";
import { Ban, FilePenLine, Pencil, Printer, Truck } from "lucide-react";
import type { SalesSlip, SalesSlipItem } from "@/entities/farm/types";
import { formatShortDate } from "@/shared/lib/dateFormat";
import { DataTable } from "@/shared/ui/DataTable";
import { SalesSlipCorrectionDialog } from "./SalesSlipCorrectionDialog";
import { SalesSlipInternalMemo } from "./SalesSlipInternalMemo";
import { SalesSlipPrintDialog } from "./SalesSlipPrintDialog";
import {
  DetailCard,
  DetailActionButton,
  DetailEmpty,
  DetailHeader,
  DetailNote,
  DetailStats,
} from "@/shared/ui/DetailCard";
import { useConfirm } from "@/shared/ui/ConfirmDialog";
const salesSlipItemColumns: ColumnDef<SalesSlipItem, unknown>[] = [
  {
    id: "itemName",
    header: "품종명 / 속",
    cell: ({ row }) => (
      <>
        <strong>{row.original.itemName}</strong>
        {row.original.genus ? (
          <span className="ml-1.5 text-xs font-normal text-muted-foreground">
            {row.original.genus}
          </span>
        ) : null}
      </>
    ),
    size: 180,
    meta: { cellClassName: "font-semibold" },
  },
  {
    accessorKey: "spec",
    header: "규격",
    cell: ({ row }) => row.original.spec ?? "-",
    size: 90,
  },
  {
    accessorKey: "quantity",
    header: "수량",
    size: 80,
    meta: { align: "right" },
  },
  {
    accessorKey: "unit",
    header: "단위",
    cell: ({ row }) => row.original.unit ?? "-",
    size: 70,
  },
  {
    accessorKey: "boxes",
    header: "상자",
    cell: ({ row }) => row.original.boxes?.toLocaleString() ?? "-",
    size: 70,
    meta: { align: "right" },
  },
  {
    accessorKey: "unitPrice",
    header: "단가",
    cell: ({ row }) => row.original.unitPrice.toLocaleString(),
    size: 110,
    meta: { align: "right" },
  },
  {
    accessorKey: "amount",
    header: "금액",
    cell: ({ row }) => row.original.amount.toLocaleString(),
    size: 120,
    meta: { align: "right", cellClassName: "font-semibold" },
  },
  {
    id: "allocations",
    header: "배분 난 묶음",
    cell: ({ row }) => (
      <div className="space-y-2">
        {row.original.allocations.map((allocation) => (
          <div key={allocation.id} className="rounded-md bg-muted px-2 py-2">
            <p className="font-semibold text-foreground">
              {allocation.varietyName} {allocation.allocatedQuantity}분
            </p>
            <p className="text-xs text-muted-foreground">
              {allocation.houseNumber}동 {allocation.physicalBedNumber}
              다이 {allocation.bedZoneName}
            </p>
          </div>
        ))}
        {row.original.allocations.length === 0 ? (
          <span className="text-xs text-muted-foreground">
            난 묶음 연결 없음
          </span>
        ) : null}
      </div>
    ),
    size: 220,
  },
  {
    accessorKey: "memo",
    header: "메모",
    cell: ({ row }) => row.original.memo ?? "-",
    size: 120,
  },
];
function directItemColumns(
  portions: DirectPricePortion[] | undefined,
  returnedPortions: DirectPricePortion[],
): ColumnDef<SalesSlipItem, unknown>[] {
  const byItem = new Map<number, DirectPricePortion[]>();
  for (const portion of portions ?? []) {
    const group = byItem.get(portion.itemId) ?? [];
    group.push(portion);
    byItem.set(portion.itemId, group);
  }
  const returnedByItem = new Map<number, DirectPricePortion[]>();
  for (const portion of returnedPortions) {
    const group = returnedByItem.get(portion.itemId) ?? [];
    group.push(portion);
    returnedByItem.set(portion.itemId, group);
  }
  return salesSlipItemColumns.map((column) => {
    if (
      !("accessorKey" in column) ||
      !["quantity", "unitPrice", "amount"].includes(String(column.accessorKey))
    )
      return column;
    const key = column.accessorKey as "quantity" | "unitPrice" | "amount";
    const changedPrices = (item: SalesSlipItem) => {
      const current = byItem.get(item.id) ?? [];
      const returned = returnedByItem.get(item.id) ?? [];
      const unchanged =
        current.length === 1 &&
        current[0].quantity === item.quantity &&
        current[0].unitPrice === item.unitPrice &&
        current[0].amount === item.amount;
      return portions == null || (unchanged && returned.length === 0)
        ? null
        : { current, returned };
    };
    return {
      ...column,
      meta: {
        ...column.meta,
        // Phones: three stacked columns do not show which numbers belong together.
        cardLine: (item) => {
          const prices = changedPrices(item);
          if (!prices) return undefined;
          return key === "quantity" ? (
            <PhonePriceLines item={item} {...prices} />
          ) : null;
        },
      },
      cell: ({ row }) => {
        const item = row.original;
        const prices = changedPrices(item);
        if (!prices) return item[key].toLocaleString();
        const { current, returned } = prices;
        const originalLabel = key === "unitPrice" ? "원단가" : "원금액";
        return (
          <div>
            <div className="space-y-1">
              {current.map((portion) => (
                <div
                  key={portion.sourceChangeId ?? "original"}
                  className="flex h-7 items-center justify-end gap-1 whitespace-nowrap"
                >
                  {key === "unitPrice" ? (
                    <span className="text-[10px] font-normal text-muted-foreground">
                      {portion.sourceChangeId == null ? "원가격" : "조정"}
                    </span>
                  ) : null}
                  <span>{portion[key].toLocaleString()}</span>
                </div>
              ))}
              {returned.map((portion) => (
                <div
                  key={`returned-${portion.sourceChangeId ?? "original"}`}
                  className="flex h-7 items-center justify-end gap-1 whitespace-nowrap text-[#8a968d]"
                >
                  {key === "unitPrice" ? (
                    <span className="text-[10px] font-normal">반품</span>
                  ) : null}
                  <del>{portion[key].toLocaleString()}</del>
                </div>
              ))}
              {current.length === 0 && returned.length === 0 ? (
                <div className="flex h-7 items-center justify-end text-muted-foreground">
                  —
                </div>
              ) : null}
            </div>
            {key !== "quantity" ? (
              <p className="mt-2 text-[10px] font-normal whitespace-nowrap text-muted-foreground">
                {originalLabel} {item[key].toLocaleString()}
              </p>
            ) : null}
          </div>
        );
      },
    };
  });
}

function PhonePriceLines({
  item,
  current,
  returned,
}: {
  item: SalesSlipItem;
  current: DirectPricePortion[];
  returned: DirectPricePortion[];
}) {
  const line = (portion: DirectPricePortion, label: string, gone = false) => (
    <li
      key={`${label}-${portion.sourceChangeId ?? "original"}`}
      className={`flex flex-wrap items-baseline justify-between gap-x-2 ${gone ? "text-muted-foreground" : ""}`}
    >
      <span className="text-muted-foreground">{label}</span>
      <span
        className={`ml-auto whitespace-nowrap tabular-nums ${gone ? "line-through" : ""}`}
      >
        {portion.quantity.toLocaleString()} ×{" "}
        {portion.unitPrice.toLocaleString()} ={" "}
        <strong className="font-semibold">
          {portion.amount.toLocaleString()}원
        </strong>
      </span>
    </li>
  );
  return (
    <ul className="space-y-1 rounded-md bg-muted px-2.5 py-2">
      {current.map((portion) =>
        line(portion, portion.sourceChangeId == null ? "원가격" : "조정"),
      )}
      {returned.map((portion) => line(portion, "반품", true))}
      <li className="flex justify-between gap-2 border-t border-border-subtle pt-1 text-xs text-muted-foreground">
        <span>원금액</span>
        <span className="tabular-nums">
          {item.quantity.toLocaleString()} × {item.unitPrice.toLocaleString()} ={" "}
          {item.amount.toLocaleString()}원
        </span>
      </li>
    </ul>
  );
}

function auctionItemColumns(): ColumnDef<SalesSlipItem, unknown>[] {
  const columns = salesSlipItemColumns.filter(
    (column) =>
      !(
        "accessorKey" in column &&
        ["unitPrice", "amount"].includes(String(column.accessorKey))
      ),
  );
  const lotColumns: ColumnDef<SalesSlipItem, unknown>[] = [
    {
      id: "auctionLotStatus",
      header: "경매",
      cell: ({ row }) =>
        row.original.auctionLot ? (
          <AuctionLotStageBadge
            stage={row.original.auctionLot.stage ?? "미상"}
          />
        ) : row.original.auctionShipmentLotId == null ? (
          "출하 전"
        ) : (
          "조회 불가"
        ),
      size: 120,
    },
    ...(
      [
        ["soldQuantity", "낙찰"],
        ["waitingQuantity", "대기"],
        ["returnedQuantity", "반환"],
      ] as const
    ).map(
      ([key, header]): ColumnDef<SalesSlipItem, unknown> => ({
        id: key,
        header,
        size: 70,
        cell: ({ row }) =>
          row.original.auctionLot?.[key]?.toLocaleString() ?? "-",
        meta: { align: "right" },
      }),
    ),
    {
      id: "auctionLotLink",
      header: "출하 품목",
      size: 90,
      cell: ({ row }) =>
        row.original.auctionShipmentLotId == null ? (
          "-"
        ) : (
          <Link
            className="text-green-800 underline"
            href={
              `/sales/auction?lotId=${row.original.auctionShipmentLotId}&panel=detail` as Route
            }
          >
            상세 보기
          </Link>
        ),
    },
  ];
  return [...columns.slice(0, 5), ...lotColumns, ...columns.slice(5)];
}
type SalesSlipDetailProps = {
  loading?: boolean;
  salesSlip: SalesSlip | null;
  updatingSalesStatus: boolean;
  onCancelSalesSlip: (salesSlipId: number) => Promise<void>;
  onEditSalesSlip: (salesSlipId: number) => void;
  onCompleteSalesSlip: (salesSlipId: number) => Promise<void>;
  onInternalMemoSaved: (salesSlip: SalesSlip) => void;
  onCorrected: (salesSlip: SalesSlip) => void;
  /** 다른 사람이 바꾼 전표를 다시 읽는다. */
  onRefresh: () => void;
};

export function SalesSlipDetail(props: SalesSlipDetailProps) {
  if (props.loading && !props.salesSlip)
    return <DetailEmpty>전표 상세를 불러오는 중입니다.</DetailEmpty>;
  if (!props.salesSlip)
    return <DetailEmpty>선택한 전표가 없습니다.</DetailEmpty>;
  return (
    <SalesSlipLoadedDetail
      key={props.salesSlip.id}
      {...props}
      salesSlip={props.salesSlip}
    />
  );
}

function SalesSlipLoadedDetail({
  salesSlip,
  updatingSalesStatus,
  onCancelSalesSlip,
  onEditSalesSlip,
  onCompleteSalesSlip,
  onInternalMemoSaved,
  onCorrected,
  onRefresh,
}: Omit<SalesSlipDetailProps, "salesSlip"> & { salesSlip: SalesSlip }) {
  const confirm = useConfirm();
  const [printPreviewOpen, setPrintPreviewOpen] = useState(false);
  const [correcting, setCorrecting] = useState(false);
  const correctionOpener = useRef<HTMLButtonElement>(null);
  const changes = useDirectSaleChangeActions(
    salesSlip.salesType === "DIRECT" ? salesSlip.id : null,
  );
  const currentPortions =
    salesSlip.financialReviewRequired === true || changes.priceQuery.isError
      ? undefined
      : changes.priceQuery.data?.portions;
  const directColumns = directItemColumns(
    currentPortions,
    currentPortions == null
      ? []
      : (changes.priceQuery.data?.returnedPortions ?? []),
  );
  const canComplete = salesSlip.availableActions.includes("COMPLETE");
  const canEdit = salesSlip.availableActions.includes("EDIT");
  const canCancel = salesSlip.availableActions.includes("CANCEL");
  const canCorrect = salesSlip.availableActions.includes("CORRECT");
  const itemView = useSalesSlipItemView(salesSlip);
  const completeButton = (
    <DetailActionButton
      disabled={updatingSalesStatus}
      icon={Truck}
      tone="primary"
      onClick={() => void onCompleteSalesSlip(salesSlip.id)}
    >
      {salesSlip.salesType === "AUCTION" ? "출하 완료" : "출고 완료"}
    </DetailActionButton>
  );
  const printButton = (
    <DetailActionButton
      icon={Printer}
      onClick={() => setPrintPreviewOpen(true)}
    >
      인쇄
    </DetailActionButton>
  );
  // TODO: 수납 비활성화 — 전표 등록 마무리 후 연결 예정.
  return (
    <>
      <DetailCard className="flex flex-col">
        {salesSlip.financialReviewRequired === true ? (
          <p
            role="status"
            className="border-b border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900"
          >
            금액 확인이 필요합니다. 검토가 끝날 때까지 금액 수정을 할 수
            없습니다.
          </p>
        ) : null}
        <DetailHeader
          meta={[
            `전표 #${salesSlip.id}`,
            salesSlip.salesType === "AUCTION" ? "경매" : "일반 판매",
            formatShortDate(salesSlip.saleDate),
          ]}
          title={salesSlip.partner.name}
          status={
            <SalesSlipStatusBadge
              value={salesSlip.salesStatus}
              salesType={salesSlip.salesType}
            />
          }
          summary={
            <DetailStats
              items={[
                {
                  label: "총 금액",
                  value: salesSlip.totalAmount.toLocaleString(),
                  unit: "원",
                  emphasis: "primary",
                },
                {
                  label: "품목",
                  value: salesSlip.items.length.toLocaleString(),
                  unit: "건",
                },
              ]}
            />
          }
          // 출고·출하 완료가 가능하면 그 단추를, 아니면 인쇄를 고정한다.
          primaryAction={canComplete ? completeButton : printButton}
          actions={
            <>
              {canComplete ? printButton : null}
              {canEdit ? (
                <DetailActionButton
                  icon={Pencil}
                  onClick={() => onEditSalesSlip(salesSlip.id)}
                >
                  전표 수정
                </DetailActionButton>
              ) : null}
              {canCorrect ? (
                <DetailActionButton
                  // 정정은 PC·태블릿에서만 한다. 휴대폰에는 아래 안내를 보여준다.
                  className="max-md:hidden"
                  icon={FilePenLine}
                  onClick={(event) => {
                    correctionOpener.current = event.currentTarget;
                    setCorrecting(true);
                  }}
                >
                  전표 정정
                </DetailActionButton>
              ) : null}
              {changes.actions}
              {canCancel ? (
                <DetailActionButton
                  disabled={updatingSalesStatus}
                  icon={Ban}
                  tone="danger"
                  onClick={async () => {
                    if (
                      await confirm({
                        title: "이 전표를 취소할까요?",
                        description: "취소 후에는 되돌릴 수 없습니다.",
                        confirmLabel: "전표 취소",
                        cancelLabel: "닫기",
                        tone: "destructive",
                      })
                    ) {
                      void onCancelSalesSlip(salesSlip.id);
                    }
                  }}
                >
                  전표 취소
                </DetailActionButton>
              ) : null}
            </>
          }
        />

        {itemView.infoError}
        <DetailNote label="메모" hint="인쇄됨" value={salesSlip.memo} />
        <SalesSlipInternalMemo
          salesSlip={salesSlip}
          onSaved={onInternalMemoSaved}
        />
        {canCorrect ? (
          <p className="border-b border-border-subtle px-3 py-2 text-xs text-muted-foreground md:hidden">
            전표 정정은 PC·태블릿에서 할 수 있습니다.
          </p>
        ) : null}
        {/* 품목 영역은 패널의 남은 높이를 모두 차지하고, 표·사진은 그 안에서 스크롤한다. */}
        <div className="flex min-h-[22rem] flex-1 flex-col px-3 py-2">
          {itemView.panel}
          <div
            className={
              itemView.panel ? "hidden" : "flex min-h-0 flex-1 flex-col"
            }
          >
            {salesSlip.salesType === "DIRECT" &&
            changes.priceQuery.isPending ? (
              <p className="mb-2 text-xs text-muted-foreground">
                현재 가격 구성을 불러오는 중입니다. 원판매 내용을 표시합니다.
              </p>
            ) : null}
            {salesSlip.salesType === "DIRECT" && changes.priceQuery.isError ? (
              <div
                role="alert"
                className="mb-2 flex items-center gap-2 text-xs text-red-700"
              >
                <span>
                  현재 가격 구성을 불러오지 못했습니다. 원판매 내용을
                  표시합니다.
                </span>
                <button
                  type="button"
                  className="underline"
                  onClick={() => void changes.priceQuery.refetch()}
                >
                  다시 불러오기
                </button>
              </div>
            ) : null}
            <div className="min-h-0 flex-1">
              <DataTable
                columns={
                  salesSlip.salesType === "AUCTION"
                    ? auctionItemColumns()
                    : directColumns
                }
                data={salesSlip.items}
                emptyMessage="품목이 없습니다."
                getRowId={(row) => String(row.id)}
                settingsKey={
                  salesSlip.salesType === "AUCTION"
                    ? "sales.slipDetail.auctionItems"
                    : "sales.slipDetail.items"
                }
                actions={itemView.toggle}
                title="품목"
                totalLabel={`총 ${salesSlip.items.length.toLocaleString()}건`}
                mobileCard="fields"
              />
            </div>
          </div>

          {/* TODO: 수납 비활성화 — 전표 등록 마무리 후 연결 예정. 수납 패널을 마운트하지 않는다. */}
        </div>
      </DetailCard>

      {changes.dialogs}

      {correcting ? (
        <SalesSlipCorrectionDialog
          salesSlip={salesSlip}
          onSaved={(saved) => {
            onCorrected(saved);
            setCorrecting(false);
          }}
          onRefresh={() => {
            onRefresh();
            setCorrecting(false);
          }}
          onClose={() => setCorrecting(false)}
          onRestoreFocus={() => correctionOpener.current?.focus()}
        />
      ) : null}

      {printPreviewOpen ? (
        <SalesSlipPrintDialog
          salesSlip={salesSlip}
          onClose={() => setPrintPreviewOpen(false)}
        />
      ) : null}
    </>
  );
}
