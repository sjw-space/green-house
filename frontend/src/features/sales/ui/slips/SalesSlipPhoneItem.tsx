import type { ReactNode } from "react";
import Link from "next/link";
import type { Route } from "next";
import { ChevronRight } from "lucide-react";
import type { SalesSlipItem } from "@/entities/farm/types";
import { DetailField, DetailFields } from "@/shared/ui/DetailCard";
import { PhoneRow } from "@/shared/ui/PhoneRow";
import type { DirectPricePortion } from "../../api/directChangeTypes";
import { AuctionLotStageBadge } from "../common/SalesStatusBadge";

function itemNote(item: SalesSlipItem) {
  return [item.genus, item.spec].filter(Boolean).join(" · ");
}

function itemMemo(item: SalesSlipItem) {
  return item.memo ? (
    <span className="block text-sm break-words whitespace-pre-wrap text-foreground-subtle">
      {item.memo}
    </span>
  ) : null;
}

/** One item of an auction slip below 1024px: where its quantity went. */
export function AuctionSlipPhoneItem({ item }: { item: SalesSlipItem }) {
  const lot = item.auctionLot;
  const waiting = lot?.waitingQuantity ?? 0;
  return (
    <PhoneRow
      title={item.itemName}
      note={itemNote(item)}
      status={
        lot ? (
          <AuctionLotStageBadge stage={lot.stage ?? "미상"} />
        ) : item.auctionShipmentLotId == null ? (
          "출하 전"
        ) : (
          "조회 불가"
        )
      }
      sub={
        lot ? (
          <>
            낙찰 {(lot.soldQuantity ?? 0).toLocaleString()} ·{" "}
            {waiting > 0 ? (
              <strong className="font-semibold text-info">
                대기 {waiting.toLocaleString()}
              </strong>
            ) : (
              "대기 0"
            )}{" "}
            · 반환 {(lot.returnedQuantity ?? 0).toLocaleString()}
          </>
        ) : item.boxes != null ? (
          `${item.boxes.toLocaleString()}상자`
        ) : null
      }
      value={item.quantity.toLocaleString()}
      unit="분"
    >
      {itemMemo(item)}
    </PhoneRow>
  );
}

/**
 * One item of a direct sale below 1024px. After a price change or a return, `changed` holds the
 * quantities at each price.
 */
export function DirectSlipPhoneItem({
  item,
  changed,
}: {
  item: SalesSlipItem;
  changed: {
    current: DirectPricePortion[];
    returned: DirectPricePortion[];
  } | null;
}) {
  return (
    <PhoneRow
      title={item.itemName}
      note={itemNote(item)}
      sub={
        changed
          ? "원금액"
          : `${item.quantity.toLocaleString()}분 × ${item.unitPrice.toLocaleString()}원`
      }
      value={changed ? null : item.amount.toLocaleString()}
      unit="원"
    >
      {changed ? <PriceLines item={item} {...changed} /> : null}
      {itemMemo(item)}
    </PhoneRow>
  );
}

function PriceLines({
  item,
  current,
  returned,
}: {
  item: SalesSlipItem;
  current: DirectPricePortion[];
  returned: DirectPricePortion[];
}) {
  return (
    <>
      <PriceLine label="원금액" portion={item} tone="muted" />
      {current.map((portion) => (
        <PriceLine
          key={`current-${portion.sourceChangeId ?? "original"}`}
          label={portion.sourceChangeId == null ? "원가격" : "조정"}
          portion={portion}
        />
      ))}
      {returned.map((portion) => (
        <PriceLine
          key={`returned-${portion.sourceChangeId ?? "original"}`}
          label="반품"
          portion={portion}
          tone="gone"
        />
      ))}
    </>
  );
}

function PriceLine({
  label,
  portion,
  tone = "now",
}: {
  label: string;
  portion: Pick<DirectPricePortion, "quantity" | "unitPrice" | "amount">;
  tone?: "now" | "muted" | "gone";
}) {
  const figures = `${portion.quantity.toLocaleString()} × ${portion.unitPrice.toLocaleString()} = `;
  const Figures: "del" | "span" = tone === "gone" ? "del" : "span";
  return (
    <span className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm text-muted-foreground tabular-nums">
      <span>{label}</span>
      <Figures className="ml-auto whitespace-nowrap">
        {figures}
        <span
          className={
            tone === "now" ? "text-base font-semibold text-foreground" : ""
          }
        >
          {portion.amount.toLocaleString()}원
        </span>
      </Figures>
    </span>
  );
}

/** What a tap on the line opens: how it was packed and which orchid groups it came from. */
export function SlipPhoneItemMore({ item }: { item: SalesSlipItem }) {
  return (
    <>
      <DetailFields inset={false}>
        <DetailField
          label="포장"
          value={[
            item.unit == null ? null : `${item.unit.toLocaleString()}분`,
            item.boxes == null ? null : `${item.boxes.toLocaleString()}상자`,
          ]
            .filter(Boolean)
            .join(" × ")}
        />
        <DetailField
          label="난 묶음"
          value={
            item.allocations.length === 0
              ? "난 묶음 연결 없음"
              : item.allocations.map(
                  (allocation): ReactNode => (
                    <span key={allocation.id} className="block">
                      {allocation.houseNumber}동 {allocation.physicalBedNumber}
                      다이 {allocation.bedZoneName}
                      <span className="text-sm text-muted-foreground">
                        {" "}
                        · {allocation.varietyName}{" "}
                        {allocation.allocatedQuantity.toLocaleString()}분
                      </span>
                    </span>
                  ),
                )
          }
        />
      </DetailFields>
      {item.auctionShipmentLotId == null ? null : (
        <Link
          className="mt-2.5 flex h-11 items-center justify-center gap-1 rounded-sm border border-input bg-white text-[0.9375rem] text-foreground-subtle"
          href={
            `/sales/auction?lotId=${item.auctionShipmentLotId}&panel=detail` as Route
          }
        >
          출하 품목 보기
          <ChevronRight aria-hidden="true" className="size-4" />
        </Link>
      )}
    </>
  );
}
