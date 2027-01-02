"use client";

import { useId, type ComponentProps } from "react";
import { CardFields, CardRow, SegmentedRadio } from "@/shared/ui/CardFields";
import { buttonVariants } from "@/shared/ui/primitives/button";
import { cn } from "@/shared/lib/cn";
import { salesDispatchLabel } from "../../lib/salesDisplay";
import { hasNoSalesItems } from "../../lib/salesForm";
import type { SalesReviewField } from "../../model/types";
import { BusinessPartnerSelect } from "../common/BusinessPartnerSelect";
import { SelectField, TextField } from "../common/FormFields";
import { ReviewReason, useReviewCell } from "../common/InputReview";
import type { SalesSlipCreateForm } from "./SalesSlipCreateForm";
import { SalesOrchidGroupSearchSelect } from "./SalesOrchidGroupSearchSelect";
import { SalesSlipItemTable } from "./SalesSlipItemTable";
import { slipReview } from "./slipInputReviews";

/**
 * What one fills in of a slip on wide screens, in the order of the paper slip: who and when, then
 * the items as one table. Only the table scrolls: put it in a column with a height.
 */
export function SalesSlipFields({
  form,
  mode,
  disabled,
  readOnly = false,
  narrow = false,
  selectedGroups,
  onConfirmReview,
  onConnectGroups,
  onAddItem,
  onSelectGroups,
  onRemoveGroup,
  onAutomaticAllocation,
  onResetAllocation,
  onAllocationChange,
  onChange,
  onRemoveItem,
  onSalesTypeChange,
  onRecordingModeChange,
  onUpdateItem,
}: Pick<
  ComponentProps<typeof SalesSlipCreateForm>,
  | "form"
  | "mode"
  | "readOnly"
  | "selectedGroups"
  | "onConfirmReview"
  | "onConnectGroups"
  | "onAddItem"
  | "onSelectGroups"
  | "onRemoveGroup"
  | "onAutomaticAllocation"
  | "onResetAllocation"
  | "onAllocationChange"
  | "onChange"
  | "onRemoveItem"
  | "onSalesTypeChange"
  | "onRecordingModeChange"
  | "onUpdateItem"
> & {
  disabled: boolean;
  /** Beside a photo: two fields in a line instead of three. */
  narrow?: boolean;
}) {
  const id = useId();
  const auction = form.salesType === "AUCTION";
  const editing = mode === "edit";
  const noItems = hasNoSalesItems(form);
  const reviewFor = (field: SalesReviewField) =>
    slipReview(form, field, onConfirmReview);
  const typeReview = reviewFor("SALES_TYPE");
  const typeCell = useReviewCell(typeReview);
  // Grey for as long as it can only be read, not for the moment of a save.
  const readOnlyClassName = readOnly && "bg-panel";
  const groupSelect = (
    <SalesOrchidGroupSearchSelect
      buttonClassName={cn(
        buttonVariants({ variant: "outline" }),
        "[&>svg]:hidden",
      )}
      disabled={disabled}
      selectedIds={selectedGroups.map((group) => group.orchidGroupId)}
      onSelect={onSelectGroups}
    />
  );
  const date = (
    <TextField
      label={auction ? "출하일" : "판매일"}
      required
      type="date"
      review={reviewFor("SALE_DATE")}
      disabled={disabled}
      value={form.saleDate}
      onChange={(value) => onChange("saleDate", value)}
    />
  );
  const partner = (
    <BusinessPartnerSelect
      key={form.salesType}
      layout="cell"
      label={auction ? "경매장" : "거래처"}
      value={form.partnerId}
      onChange={(value) => onChange("partnerId", value)}
      auctionHouse={auction}
      activeOnly
      creatable
      writtenName={form.writtenPartnerName}
      suggestions={form.partnerCandidates}
      review={reviewFor("PARTNER")}
      required
      disabled={disabled}
    />
  );
  const status = (
    <SelectField
      label="출고·출하"
      required
      disabled={disabled || editing || form.recordOnly}
      value={form.salesStatus}
      onChange={(value) => onChange("salesStatus", value)}
    >
      {(auction
        ? (["출하 완료", "작성중"] as const)
        : (["작성중", "출고 완료"] as const)
      ).map((status) => (
        <option key={status} value={status}>
          {status === "작성중"
            ? salesDispatchLabel(status, form.salesType)
            : status}
        </option>
      ))}
    </SelectField>
  );
  const memo = (
    <TextField
      label="메모"
      trailing="인쇄됨"
      review={reviewFor("SLIP_MEMO")}
      disabled={disabled}
      value={form.memo}
      onChange={(value) => onChange("memo", value)}
    />
  );
  const internalMemo = (
    <TextField
      label="내부 메모"
      trailing="인쇄 안 됨"
      maxLength={1000}
      disabled={disabled}
      value={form.internalMemo}
      onChange={(value) => onChange("internalMemo", value)}
    />
  );

  return (
    <>
      {editing ? null : (
        <fieldset
          disabled={disabled}
          className={cn(
            "flex shrink-0 flex-wrap items-center space-y-0! gap-x-5 gap-y-2",
            narrow && "gap-x-3 gap-y-1.5",
          )}
        >
          <div
            {...typeCell}
            className={cn(
              "rounded-sm",
              typeCell.className,
              typeReview && "-m-1 p-1",
            )}
          >
            <SegmentedRadio
              label="판매 유형"
              describedBy={typeReview && `${id}-type`}
              value={form.salesType}
              options={[
                { value: "DIRECT", label: "일반 판매" },
                { value: "AUCTION", label: "경매 판매" },
              ]}
              onChange={(type) => {
                onSalesTypeChange(type);
                onConfirmReview?.("SALES_TYPE");
              }}
            />
            <ReviewReason id={`${id}-type`} review={typeReview} />
          </div>
          <SegmentedRadio
            label="등록 방법"
            value={form.recordOnly ? "RECORD" : "GROUP"}
            options={[
              { value: "GROUP", label: "난 묶음 연결" },
              { value: "RECORD", label: "기록만 등록" },
            ]}
            onChange={(value) => onRecordingModeChange(value === "RECORD")}
          />
          <p className="text-meta break-keep text-muted-foreground">
            {form.recordOnly
              ? "이미 끝난 판매·출하를 재고 변경 없이 기록합니다. 등록한 전표는 다시 등록하지 마세요."
              : "난 묶음을 골라 담습니다. 출고·출하 상태에 따라 재고에 반영됩니다."}
          </p>
        </fieldset>
      )}
      <CardFields
        className={cn(
          "shrink-0",
          narrow ? "[--card-label:4.375rem]" : "[--card-label:4.875rem]",
          readOnlyClassName,
        )}
      >
        {narrow ? (
          <CardRow columns={2}>
            {date}
            {partner}
            {status}
            {memo}
            {internalMemo}
          </CardRow>
        ) : (
          <>
            <CardRow columns={3}>
              {date}
              {partner}
              {status}
            </CardRow>
            <CardRow columns={2}>
              {memo}
              {internalMemo}
            </CardRow>
          </>
        )}
      </CardFields>
      <div className="mb-1.5! flex h-8 shrink-0 items-center gap-2">
        <h3 className="text-sm font-semibold text-foreground">판매 품목</h3>
        {noItems ? null : (
          <>
            <span className="text-sm text-muted-foreground tabular-nums">
              {form.items.length}건
            </span>
            {form.recordOnly ? null : (
              <span className="ml-auto">{groupSelect}</span>
            )}
          </>
        )}
      </div>
      {noItems ? (
        <div className="mt-0! flex min-h-32 flex-1 flex-col items-center justify-center gap-3 rounded-sm border border-border text-sm text-muted-foreground">
          난 묶음을 고르면 품종, 위치, 가용 수량이 줄로 들어옵니다.
          {groupSelect}
        </div>
      ) : (
        <SalesSlipItemTable
          // Another way of recording starts with other lines.
          key={String(form.recordOnly)}
          form={form}
          editable={!editing}
          disabled={disabled}
          className={cn(readOnlyClassName)}
          onConfirmReview={onConfirmReview}
          onConnectGroups={onConnectGroups}
          onAddItem={onAddItem}
          onRemoveItem={onRemoveItem}
          onUpdateItem={onUpdateItem}
          onSelectVariety={(indices, variety) =>
            indices.forEach((index) => {
              onUpdateItem(index, "itemName", variety.name);
              onUpdateItem(index, "genus", variety.genus);
              onUpdateItem(index, "varietyId", String(variety.id));
            })
          }
          onRemoveGroup={onRemoveGroup}
          onAutomaticAllocation={onAutomaticAllocation}
          onResetAllocation={onResetAllocation}
          onAllocationChange={onAllocationChange}
        />
      )}
    </>
  );
}
