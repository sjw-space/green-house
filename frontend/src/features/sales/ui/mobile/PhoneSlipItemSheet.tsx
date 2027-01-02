import { useEffect, useId, useRef, type ReactNode } from "react";
import { ChevronRight, Trash2, X } from "lucide-react";
import { slipVarietyTexts } from "@/entities/farm/slipVariety";
import { cn } from "@/shared/lib/cn";
import {
  CardCell,
  CardFields,
  CardHint,
  CardRow,
} from "@/shared/ui/CardFields";
import { Button, buttonVariants } from "@/shared/ui/primitives/button";
import { Dialog, DialogDescription } from "@/shared/ui/primitives/dialog";
import { Input } from "@/shared/ui/primitives/input";
import { SheetActions, SheetContent } from "@/shared/ui/primitives/sheet";
import {
  calculateSalesItemAllocated,
  calculateSalesItemAmount,
  selectedSalesGroups,
} from "../../lib/salesForm";
import type { SalesItemGroup } from "../../lib/salesPhotoReviews";
import type { SalesReviewField } from "../../model/types";
import { TextField } from "../common/FormFields";
import { ReviewReason, useReviewCell } from "../common/InputReview";
import type { SalesSlipCreateForm } from "../slips/SalesSlipCreateForm";
import { SalesOrchidGroupSearchSelect } from "../slips/SalesOrchidGroupSearchSelect";
import { SalesRecordedVarietySelect } from "../slips/SalesRecordedVarietySelect";
import { slipItemReview, slipVarietyReview } from "../slips/slipInputReviews";
import { itemPlace } from "./PhoneSlipItemRow";

type FormProps = Parameters<typeof SalesSlipCreateForm>[0];

/**
 * The fields of one item of a slip, over the list of them. What is typed is in the slip at once, so
 * it closes without a button to keep it.
 */
export function PhoneSlipItemSheet({
  form,
  index,
  group,
  position,
  total,
  editable,
  disabled,
  photo,
  reviews,
  onConfirmReview,
  onConnectGroups,
  onAddItem,
  onRemoveItem,
  onUpdateItem,
  onRemoveGroup,
  onAutomaticAllocation,
  onResetAllocation,
  onAllocationChange,
  onNext,
  onOpenItem,
  onClose,
}: Pick<
  FormProps,
  | "form"
  | "onConfirmReview"
  | "onConnectGroups"
  | "onAddItem"
  | "onRemoveItem"
  | "onUpdateItem"
  | "onRemoveGroup"
  | "onAutomaticAllocation"
  | "onResetAllocation"
  | "onAllocationChange"
> & {
  index: number;
  /** The lines of the same variety, this one among them. */
  group: SalesItemGroup;
  position: number;
  total: number;
  /** Items can be added and removed: not when a saved slip is changed. */
  editable: boolean;
  disabled: boolean;
  /** The paper it was read from. */
  photo?: ReactNode;
  /** What has to be looked at, with its buttons. */
  reviews?: ReactNode;
  /** Missing on the last one. */
  onNext?: () => void;
  onOpenItem: (index: number) => void;
  onClose: () => void;
}) {
  const id = useId();
  const topRef = useRef<HTMLDivElement>(null);
  const item = form.items[index];
  const direct = form.salesType === "DIRECT";
  const lines = group.rows.map((row) => row.index);
  const reviewFor = (field: SalesReviewField) =>
    slipItemReview(item, index, field, onConfirmReview);
  const varietyReview = slipVarietyReview(form, lines, onConfirmReview);
  const varietyCell = useReviewCell(varietyReview);
  const amountReview = reviewFor("AMOUNT");
  const amountCell = useReviewCell(amountReview);
  const texts = slipVarietyTexts(item.itemName, item.genus);
  const quantity = Number(item.quantity || 0);
  const allocated = calculateSalesItemAllocated(item);
  const available = item.allocations.reduce(
    (sum, allocation) => sum + allocation.availableQuantity,
    0,
  );
  const split =
    editable && item.itemName ? (
      <Button
        variant="outline"
        className={cn("px-3", form.recordOnly ? "h-12 text-base" : "h-9")}
        disabled={disabled}
        onClick={() => {
          onAddItem(index);
          onOpenItem(index + 1);
        }}
      >
        품목 분리
      </Button>
    ) : null;
  const connect = onConnectGroups ? (
    <SalesOrchidGroupSearchSelect
      label={item.allocations.length ? "묶음 더 연결" : "난 묶음 연결"}
      buttonClassName={cn(
        buttonVariants({
          variant: item.allocations.length ? "outline" : "default",
        }),
        "h-9 px-3 [&>svg]:hidden",
      )}
      initialKeyword={item.itemName}
      disabled={disabled}
      selectedIds={selectedSalesGroups(form.items).map(
        (allocation) => allocation.orchidGroupId,
      )}
      onSelect={(groups) => onConnectGroups(lines, groups)}
    />
  ) : null;

  // The next item starts at its first field, not where the last one was scrolled to.
  useEffect(() => {
    topRef.current?.scrollIntoView({ block: "start" });
  }, [index]);

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent
        title={
          <span className="flex items-baseline gap-2">
            <span className="shrink-0 tabular-nums">
              {position} / {total} 품목
            </span>
            {form.recordOnly ? null : (
              <span className="min-w-0 truncate text-sm font-normal text-muted-foreground">
                {[item.itemName, item.genus].filter(Boolean).join(" · ")}
              </span>
            )}
          </span>
        }
      >
        <DialogDescription className="sr-only">
          고친 값은 바로 전표에 들어갑니다.
        </DialogDescription>
        {photo}
        <div ref={topRef} className="-mt-3 h-0" />
        {form.recordOnly ? null : (
          <div className="-mx-4 -mt-3 flex items-center justify-between gap-3 border-b border-border px-4 py-2.5">
            <div className="min-w-0">
              <p
                {...varietyCell}
                className={cn(
                  "text-base break-keep",
                  varietyCell.className,
                  !item.allocations.length && "text-muted-foreground",
                )}
              >
                {itemPlace(item) || "연결한 난 묶음이 없습니다."}
                <ReviewReason id={`${id}-variety`} review={varietyReview} />
              </p>
              {item.allocations.length ? (
                <p className="text-sm text-muted-foreground tabular-nums">
                  판매 가능 {available.toLocaleString()}분
                </p>
              ) : null}
            </div>
            {item.allocations.length || !connect ? split : connect}
          </div>
        )}
        <CardFields>
          {form.recordOnly ? (
            <CardRow>
              <CardCell {...varietyCell} label="품종 / 속">
                <SalesRecordedVarietySelect
                  key={index}
                  compactLabel="품종명 / 속"
                  varietyId={item.varietyId}
                  name={item.itemName}
                  genus={item.genus}
                  suggestions={item.varietyCandidates}
                  review={varietyReview}
                  disabled={disabled}
                  onSelect={(variety) =>
                    lines.forEach((line) => {
                      onUpdateItem(line, "itemName", variety.name);
                      onUpdateItem(line, "genus", variety.genus);
                      onUpdateItem(line, "varietyId", String(variety.id));
                    })
                  }
                />
              </CardCell>
            </CardRow>
          ) : null}
          <CardRow phonePairs>
            <TextField
              label="등급"
              disabled={disabled}
              review={reviewFor("GRADE")}
              maxLength={100}
              value={item.spec}
              onChange={(value) => onUpdateItem(index, "spec", value)}
            />
            <TextField
              label="단위"
              type="number"
              min={1}
              disabled={disabled}
              review={reviewFor("UNIT")}
              value={item.unit}
              onChange={(value) => onUpdateItem(index, "unit", value)}
            />
            <TextField
              label="상자 수"
              type="number"
              disabled={disabled}
              review={reviewFor("BOXES")}
              value={item.boxes}
              onChange={(value) => onUpdateItem(index, "boxes", value)}
            />
            <TextField
              label="수량"
              type="number"
              required
              disabled={disabled}
              review={reviewFor("QUANTITY")}
              value={item.quantity}
              onChange={(value) => onUpdateItem(index, "quantity", value)}
            />
            {direct ? (
              <TextField
                label="단가"
                type="number"
                required
                disabled={disabled}
                review={reviewFor("UNIT_PRICE")}
                value={item.unitPrice}
                onChange={(value) => onUpdateItem(index, "unitPrice", value)}
              />
            ) : null}
            {direct ? (
              <CardCell {...amountCell} label="금액">
                <strong className="font-semibold tabular-nums">
                  {calculateSalesItemAmount(item).toLocaleString()}
                </strong>
                <ReviewReason id={`${id}-amount`} review={amountReview} />
              </CardCell>
            ) : null}
          </CardRow>
          <CardRow>
            <TextField
              label="품목 메모"
              disabled={disabled}
              review={reviewFor("ITEM_MEMO")}
              maxLength={1000}
              placeholder={texts?.memoExample ?? "없음"}
              value={item.memo}
              onChange={(value) => onUpdateItem(index, "memo", value)}
            />
          </CardRow>
        </CardFields>
        {(form.recordOnly && (texts?.hint || lines.length > 1)) || reviews ? (
          <div className="-mt-2">
            {form.recordOnly && texts?.hint ? (
              <CardHint className="px-0">{texts.hint}</CardHint>
            ) : null}
            {form.recordOnly && lines.length > 1 ? (
              <CardHint className="px-0">
                품종을 바꾸면 같은 품종 {lines.length}줄이 함께 바뀝니다.
              </CardHint>
            ) : null}
            {reviews}
          </div>
        ) : null}
        {!form.recordOnly && item.allocations.length ? (
          <section aria-label="재고 배분">
            <div className="flex flex-wrap items-center justify-end gap-2">
              <h3 className="mr-auto flex items-baseline gap-2 text-base font-semibold">
                재고 배분
                <span
                  className={cn(
                    "text-sm tabular-nums",
                    quantity > 0 && quantity === allocated
                      ? "font-normal text-muted-foreground"
                      : "text-warning",
                  )}
                >
                  {allocated.toLocaleString()} / {quantity.toLocaleString()}분
                </span>
              </h3>
              {connect}
              <Button
                variant="outline"
                className="h-9 px-3"
                disabled={disabled}
                onClick={() => onAutomaticAllocation(index)}
              >
                자동 배분
              </Button>
              <Button
                variant="outline"
                className="h-9 px-3"
                aria-label="배분 초기화"
                disabled={disabled}
                onClick={() => onResetAllocation(index)}
              >
                초기화
              </Button>
            </div>
            <ul
              aria-label={`${item.itemName || "판매 품목"} 재고 배분 내역`}
              className="mt-1 divide-y divide-border-subtle"
            >
              {item.allocations.map((allocation, allocationIndex) => (
                <li
                  key={allocation.orchidGroupId}
                  className="flex min-h-13 items-center gap-2 py-1"
                >
                  <span className="min-w-0 flex-1 text-base break-keep">
                    {allocation.locationLabel}{" "}
                    <span className="text-sm whitespace-nowrap text-muted-foreground tabular-nums">
                      가능 {allocation.availableQuantity.toLocaleString()}분
                    </span>
                  </span>
                  <Input
                    type="number"
                    min={0}
                    aria-label={`${allocation.varietyName} ${allocation.locationLabel} 배분 수량`}
                    disabled={disabled}
                    className="h-11 w-22 shrink-0 text-base tabular-nums"
                    value={allocation.quantity}
                    onChange={(event) =>
                      onAllocationChange(
                        index,
                        allocationIndex,
                        "quantity",
                        event.target.value,
                      )
                    }
                  />
                  <button
                    type="button"
                    aria-label={`${allocation.locationLabel} 난 묶음 빼기`}
                    disabled={disabled}
                    className="-mr-2.5 grid size-11 shrink-0 place-items-center rounded-sm text-foreground-subtle disabled:opacity-60"
                    onClick={() => {
                      // Items that came only from this group go with it, and the others move up.
                      if (editable && item.allocations.length === 1) onClose();
                      onRemoveGroup(allocation.orchidGroupId);
                    }}
                  >
                    <X className="size-5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <SheetActions className="flex gap-2">
          {editable && (!form.recordOnly || form.items.length > 1) ? (
            <Button
              variant="destructive-outline"
              className="size-12 px-0"
              aria-label="품목 제거"
              disabled={disabled}
              onClick={() => {
                onClose();
                onRemoveItem(index);
              }}
            >
              <Trash2 className="size-5" aria-hidden="true" />
            </Button>
          ) : null}
          {form.recordOnly ? split : null}
          <Button
            className="h-12 min-w-0 flex-1 text-base"
            onClick={onNext ?? onClose}
          >
            {onNext ? (
              <>
                다음 품목
                <ChevronRight className="size-4.5" aria-hidden="true" />
              </>
            ) : (
              "입력 완료"
            )}
          </Button>
        </SheetActions>
      </SheetContent>
    </Dialog>
  );
}
