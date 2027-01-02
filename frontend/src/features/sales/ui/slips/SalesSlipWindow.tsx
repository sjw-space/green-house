"use client";

import { useId, type ComponentProps } from "react";
import { CardFields, CardRow, SegmentedRadio } from "@/shared/ui/CardFields";
import { DialogFrame } from "@/shared/ui/DialogFrame";
import { Button, buttonVariants } from "@/shared/ui/primitives/button";
import { cn } from "@/shared/lib/cn";
import { salesDispatchLabel } from "../../lib/salesDisplay";
import { hasNoSalesItems, salesSlipMissing } from "../../lib/salesForm";
import { BusinessPartnerSelect } from "../common/BusinessPartnerSelect";
import { SelectField, TextField } from "../common/FormFields";
import type { SalesSlipCreateForm } from "./SalesSlipCreateForm";
import { SalesOrchidGroupSearchSelect } from "./SalesOrchidGroupSearchSelect";
import { SalesSlipItemTable } from "./SalesSlipItemTable";

/**
 * The window for writing or changing a slip on wide screens, in the order of the paper slip: who
 * and when, the items as one table, the total. Only the table scrolls. Phones have
 * `SalesSlipCreateForm`.
 */
export function SalesSlipWindow({
  errorMessage,
  form,
  mode,
  saving,
  totalAmount,
  onAddItem,
  onSelectGroups,
  onRemoveGroup,
  onAutomaticAllocation,
  onResetAllocation,
  selectedGroups,
  allocationIssue,
  onAllocationChange,
  onCancel,
  onChange,
  onRemoveItem,
  onSubmit,
  onSalesTypeChange,
  onRecordingModeChange,
  onUpdateItem,
}: Omit<
  ComponentProps<typeof SalesSlipCreateForm>,
  | "embedded"
  | "readOnly"
  | "submitLabel"
  | "pendingLabel"
  | "onConnectGroups"
  | "onConfirmReview"
>) {
  const formId = useId();
  const auction = form.salesType === "AUCTION";
  const editing = mode === "edit";
  const noItems = hasNoSalesItems(form);
  const missing = salesSlipMissing(form);
  // While something is still to be chosen, the line beside the buttons says so.
  const issue = missing ? null : allocationIssue;
  const quantity = noItems
    ? 0
    : form.items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  const typeLabel = auction ? "경매 판매" : "일반 판매";
  const groupSelect = (
    <SalesOrchidGroupSearchSelect
      buttonClassName={cn(
        buttonVariants({ variant: "outline" }),
        "[&>svg]:hidden",
      )}
      disabled={saving}
      selectedIds={selectedGroups.map((group) => group.orchidGroupId)}
      onSelect={onSelectGroups}
    />
  );

  return (
    <DialogFrame
      title={editing ? "전표 수정" : "전표 작성"}
      context={
        editing
          ? `${typeLabel} · ${form.recordOnly ? "기록만 등록" : "난 묶음 연결"}`
          : undefined
      }
      width="max-w-6xl lg:h-[calc(100dvh-2rem)] lg:max-h-[56rem]"
      saving={saving}
      onClose={onCancel}
      error={
        issue || errorMessage ? (
          <>
            {issue ? <span className="block">{issue}</span> : null}
            {errorMessage ? (
              <span className="block">{errorMessage}</span>
            ) : null}
          </>
        ) : null
      }
      note={
        <span className="flex flex-wrap items-baseline gap-x-4 text-sm text-foreground tabular-nums">
          <span>
            {noItems ? 0 : form.items.length}건 · {quantity.toLocaleString()}분
          </span>
          {auction ? null : (
            <span>
              합계{" "}
              <strong className="ml-0.5 text-lg leading-6 font-semibold">
                {totalAmount.toLocaleString()}원
              </strong>
            </span>
          )}
          {missing ? (
            <span role="status" className="ml-auto pr-1.5 text-meta text-label">
              {missing}
            </span>
          ) : null}
        </span>
      }
      actions={
        <Button
          type="submit"
          form={formId}
          disabled={saving || missing != null || issue != null}
        >
          {saving
            ? "저장 중"
            : editing
              ? "판매 전표 수정"
              : auction
                ? "경매 출하 전표 저장"
                : "판매 전표 저장"}
        </Button>
      }
    >
      <form
        id={formId}
        aria-busy={saving}
        className="flex h-full min-h-88 flex-col"
        onSubmit={(event) => {
          if (saving) event.preventDefault();
          else onSubmit(event);
        }}
      >
        {editing ? null : (
          <fieldset
            disabled={saving}
            className="flex shrink-0 flex-wrap items-center space-y-0! gap-x-5 gap-y-2"
          >
            <SegmentedRadio
              label="판매 유형"
              value={form.salesType}
              options={[
                { value: "DIRECT", label: "일반 판매" },
                { value: "AUCTION", label: "경매 판매" },
              ]}
              onChange={onSalesTypeChange}
            />
            <SegmentedRadio
              label="등록 방법"
              value={form.recordOnly ? "RECORD" : "GROUP"}
              options={[
                { value: "GROUP", label: "난 묶음 연결" },
                { value: "RECORD", label: "기록만 등록" },
              ]}
              onChange={(value) => onRecordingModeChange(value === "RECORD")}
            />
            <p className="text-meta break-keep text-label">
              {form.recordOnly
                ? "이미 끝난 판매·출하를 재고 변경 없이 기록합니다. 등록한 전표는 다시 등록하지 마세요."
                : "난 묶음을 골라 담습니다. 출고·출하 상태에 따라 재고에 반영됩니다."}
            </p>
          </fieldset>
        )}
        <CardFields className="shrink-0 [--card-label:4.875rem]">
          <CardRow columns={3}>
            <TextField
              label={auction ? "출하일" : "판매일"}
              required
              type="date"
              disabled={saving}
              value={form.saleDate}
              onChange={(value) => onChange("saleDate", value)}
            />
            <BusinessPartnerSelect
              key={form.salesType}
              layout="cell"
              label={auction ? "경매장" : "거래처"}
              value={form.partnerId}
              onChange={(value) => onChange("partnerId", value)}
              auctionHouse={auction}
              activeOnly
              creatable
              required
              disabled={saving}
            />
            <SelectField
              label="출고·출하"
              required
              disabled={saving || editing || form.recordOnly}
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
          </CardRow>
          <CardRow columns={2}>
            <TextField
              label="메모"
              trailing="인쇄됨"
              disabled={saving}
              value={form.memo}
              onChange={(value) => onChange("memo", value)}
            />
            <TextField
              label="내부 메모"
              trailing="인쇄 안 됨"
              maxLength={1000}
              disabled={saving}
              value={form.internalMemo}
              onChange={(value) => onChange("internalMemo", value)}
            />
          </CardRow>
        </CardFields>
        <div className="mb-1.5! flex h-8 shrink-0 items-center gap-2">
          <h3 className="text-sm font-semibold text-foreground">판매 품목</h3>
          {noItems ? null : (
            <>
              <span className="text-sm text-label tabular-nums">
                {form.items.length}건
              </span>
              {form.recordOnly ? null : (
                <span className="ml-auto">{groupSelect}</span>
              )}
            </>
          )}
        </div>
        {noItems ? (
          <div className="mt-0! flex min-h-32 flex-1 flex-col items-center justify-center gap-3 rounded-sm border border-border text-sm text-label">
            난 묶음을 고르면 품종, 위치, 가용 수량이 줄로 들어옵니다.
            {groupSelect}
          </div>
        ) : (
          <SalesSlipItemTable
            // Another way of recording starts with other lines.
            key={String(form.recordOnly)}
            form={form}
            editable={!editing}
            disabled={saving}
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
      </form>
    </DialogFrame>
  );
}
