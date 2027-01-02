"use client";

import {
  Fragment,
  useId,
  useState,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import { ChevronDown, X } from "lucide-react";
import { slipVarietyTexts, varietyLabel } from "@/entities/farm/slipVariety";
import { cn } from "@/shared/lib/cn";
import { CardFields } from "@/shared/ui/CardFields";
import { Button, buttonVariants } from "@/shared/ui/primitives/button";
import { Input } from "@/shared/ui/primitives/input";
import {
  calculateSalesItemAllocated,
  calculateSalesItemAmount,
} from "../../lib/salesForm";
import {
  salesItemGroups,
  type SalesItemGroup,
} from "../../lib/salesPhotoReviews";
import type { SalesOrchidGroupOption } from "@/entities/farm/types";
import type {
  SalesAllocationForm,
  SalesItemForm,
  SalesReviewField,
  SalesSlipForm,
} from "../../model/types";
import {
  ReviewReason,
  useReviewCell,
  type InputReview,
} from "../common/InputReview";
import { SalesOrchidGroupSearchSelect } from "./SalesOrchidGroupSearchSelect";
import {
  slipItemReview,
  slipVarietyReview,
  type ConfirmReview,
} from "./slipInputReviews";
import {
  SalesRecordedVarietySelect,
  VarietyName,
} from "./SalesRecordedVarietySelect";

const focusCellClassName =
  "has-[:is([data-control],[class*='-control']):focus-within]:shadow-[inset_0_0_0_1.5px_var(--color-primary)]";
const fieldClassName = cn("border-l border-border-subtle", focusCellClassName);
const inputClassName =
  "h-9.5 rounded-none border-0 bg-transparent px-(--cell) tabular-nums focus-visible:ring-0 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none";

/** In the title only where the table is narrow. */
const wideOnlyClassName = "hidden @min-[48rem]:inline";
const connectClassName = cn(
  buttonVariants({ variant: "outline" }),
  "h-7 text-meta @max-[48rem]:lg:px-1.5 [&>svg]:hidden",
);
const REVIEW_FIELDS = {
  spec: "GRADE",
  unit: "UNIT",
  boxes: "BOXES",
  quantity: "QUANTITY",
  unitPrice: "UNIT_PRICE",
} as const satisfies Partial<Record<keyof SalesItemForm, SalesReviewField>>;

/**
 * The items of a slip as one table, a line for each. The variety is written only on its first
 * line, as on the paper slip. Where an item comes from opens below its line.
 */
export function SalesSlipItemTable({
  form,
  editable,
  disabled,
  className,
  onConfirmReview,
  onConnectGroups,
  onAddItem,
  onRemoveItem,
  onUpdateItem,
  onSelectVariety,
  onRemoveGroup,
  onAutomaticAllocation,
  onResetAllocation,
  onAllocationChange,
}: {
  form: SalesSlipForm;
  /** Lines can be added and removed: not when a saved slip is changed. */
  editable: boolean;
  disabled: boolean;
  className?: string;
  /** With it, the cells that have to be looked at are marked. */
  onConfirmReview?: ConfirmReview;
  /** For lines read from a photo: gives them the groups they come from. */
  onConnectGroups?: (
    indices: number[],
    groups: SalesOrchidGroupOption[],
  ) => void;
  onAddItem: (index: number) => void;
  onRemoveItem: (index: number) => void;
  onUpdateItem: (
    index: number,
    field: keyof SalesItemForm,
    value: string,
  ) => void;
  onSelectVariety: (
    indices: number[],
    variety: { id: number; name: string; genus: string },
  ) => void;
  onRemoveGroup: (id: string) => void;
  onAutomaticAllocation: (index: number) => void;
  onResetAllocation: (index: number) => void;
  onAllocationChange: (
    index: number,
    allocationIndex: number,
    field: keyof SalesAllocationForm,
    value: string,
  ) => void;
}) {
  const tableId = useId();
  const [opened, setOpened] = useState<number[]>([]);
  const pricing = form.salesType === "DIRECT";
  const allocating = !form.recordOnly;
  const selectedIds = [
    ...new Set(
      form.items.flatMap((item) =>
        item.allocations.map((allocation) => allocation.orchidGroupId),
      ),
    ),
  ];
  const columns = 8 + (pricing ? 2 : 0) + (allocating ? 1 : 0);
  const groups = salesItemGroups(form);
  const numbers = new Map(
    groups
      .flatMap((group) => group.rows)
      .map(({ index }, order) => [index, order + 1]),
  );

  function addLine(index: number) {
    setOpened((rows) => rows.map((row) => (row > index ? row + 1 : row)));
    onAddItem(index);
  }
  function removeLine(index: number) {
    setOpened((rows) =>
      rows
        .filter((row) => row !== index)
        .map((row) => (row > index ? row - 1 : row)),
    );
    onRemoveItem(index);
  }
  function removeGroup(id: string) {
    // Lines that came only from this group go with it, and the others move up.
    if (
      editable &&
      form.items.some(
        ({ allocations }) =>
          allocations.length === 1 && allocations[0].orchidGroupId === id,
      )
    )
      setOpened([]);
    onRemoveGroup(id);
  }

  return (
    <CardFields
      className={cn(
        "@container flex min-h-0 flex-col overflow-hidden",
        className,
      )}
    >
      <div className="table-scroll min-h-0 overflow-auto overscroll-contain">
        <table
          className={cn(
            "w-full table-fixed border-separate border-spacing-0 text-left text-sm [--cell:0.375rem] @min-[64rem]:[--cell:0.625rem] [&_tr>*]:border-b [&_tr>*]:border-border-subtle [&>tbody:last-child>tr:last-child>*]:border-b-0",
            // Narrower than this it scrolls sideways rather than lose the memo.
            pricing
              ? allocating
                ? "min-w-[38rem]"
                : "min-w-[33.5rem]"
              : allocating
                ? "min-w-[30rem]"
                : "min-w-[25.5rem]",
          )}
        >
          <caption className="sr-only">판매 품목</caption>
          <colgroup>
            {/* Three widths: beside a photo on a tablet, a tablet or beside a photo, a wide window. */}
            <col className="w-7 @min-[40rem]:w-8.5 @min-[48rem]:w-10 @min-[64rem]:w-11" />
            <col
              className={
                allocating
                  ? "w-21 @min-[40rem]:w-24 @min-[48rem]:w-26 @min-[64rem]:w-45"
                  : "w-23 @min-[40rem]:w-28 @min-[48rem]:w-44 @min-[64rem]:w-55"
              }
            />
            <col className="w-10 @min-[40rem]:w-11 @min-[48rem]:w-12 @min-[64rem]:w-20" />
            <col className="w-10 @min-[40rem]:w-11 @min-[64rem]:w-16" />
            <col className="w-10 @min-[40rem]:w-11 @min-[64rem]:w-16" />
            <col className="w-11.5 @min-[40rem]:w-12 @min-[48rem]:w-14 @min-[64rem]:w-20" />
            {pricing ? (
              <>
                <col className="w-13.5 @min-[40rem]:w-15 @min-[48rem]:w-16 @min-[64rem]:w-23" />
                <col className="w-17.5 @min-[40rem]:w-19 @min-[48rem]:w-21 @min-[64rem]:w-27" />
              </>
            ) : null}
            <col />
            {allocating ? (
              <col className="w-18.5 @min-[48rem]:w-28 @min-[64rem]:w-36" />
            ) : null}
            <col
              className={
                editable ? "w-20.5 @min-[48rem]:w-23 @min-[64rem]:w-25" : "w-14"
              }
            />
          </colgroup>
          <thead>
            <tr className="[&>th]:sticky [&>th]:top-0 [&>th]:z-1 [&>th]:h-7.5 [&>th]:bg-white [&>th]:px-(--cell) [&>th]:text-meta [&>th]:font-normal [&>th]:whitespace-nowrap [&>th]:text-muted-foreground">
              <Head right>No.</Head>
              <Head required={form.recordOnly}>품종</Head>
              <Head>등급</Head>
              <Head right>단위</Head>
              <Head right>상자</Head>
              <Head right required>
                수량
              </Head>
              {pricing ? (
                <>
                  <Head right required>
                    단가
                  </Head>
                  <Head right>금액</Head>
                </>
              ) : null}
              <Head>품목 메모</Head>
              {allocating ? <Head>재고 배분</Head> : null}
              <th scope="col">
                <span className="sr-only">줄 추가와 제거</span>
              </th>
            </tr>
          </thead>
          {groups.map((group) => (
            <tbody
              key={group.key}
              aria-label={`${group.itemName ? varietyLabel(group.itemName, group.genus) : "미선택"} 품목`}
            >
              {group.rows.map(({ item, index }, row) => {
                const lines = group.rows.map((line) => line.index);
                const reviewOf = (field: SalesReviewField) =>
                  slipItemReview(item, index, field, onConfirmReview);
                const reasonId = (field: SalesReviewField) =>
                  `${tableId}-${index}-${field}`;
                const varietyReview =
                  row === 0
                    ? slipVarietyReview(form, lines, onConfirmReview)
                    : undefined;
                const amountReview = reviewOf("AMOUNT");
                const field = (
                  name: "spec" | "unit" | "boxes" | "quantity" | "unitPrice",
                  label: string,
                  className?: string,
                ) => {
                  const review = reviewOf(REVIEW_FIELDS[name]);
                  const number = name !== "spec";
                  const required = name === "quantity" || name === "unitPrice";
                  return (
                    <ReviewTd
                      review={review}
                      reasonId={reasonId(REVIEW_FIELDS[name])}
                      className={fieldClassName}
                    >
                      <Input
                        aria-label={label}
                        aria-describedby={
                          review && reasonId(REVIEW_FIELDS[name])
                        }
                        type={number ? "number" : "text"}
                        min={number ? (name === "unit" ? 1 : 0) : undefined}
                        maxLength={number ? undefined : 100}
                        required={required}
                        disabled={disabled}
                        className={cn(
                          inputClassName,
                          number && "text-right",
                          className,
                        )}
                        value={item[name]}
                        onChange={(event) =>
                          onUpdateItem(index, name, event.target.value)
                        }
                      />
                    </ReviewTd>
                  );
                };
                const open = allocating && opened.includes(index);
                return (
                  <Fragment key={index}>
                    <tr data-sales-item-index={index}>
                      <td className="px-(--cell) text-right text-muted-foreground tabular-nums">
                        {numbers.get(index)}
                      </td>
                      <ReviewTd
                        review={varietyReview}
                        reasonId={reasonId("ITEM_NAME")}
                        className={cn(
                          "px-(--cell)",
                          form.recordOnly &&
                            cn("border-l", row === 0 && focusCellClassName),
                        )}
                      >
                        {row > 0 ? (
                          <span className="sr-only">{group.itemName}</span>
                        ) : form.recordOnly ? (
                          <SalesRecordedVarietySelect
                            compactLabel="품종명 / 속"
                            genusClassName={wideOnlyClassName}
                            varietyId={group.varietyId}
                            name={group.itemName}
                            genus={group.genus}
                            suggestions={item.varietyCandidates}
                            review={varietyReview}
                            disabled={disabled}
                            onSelect={(variety) =>
                              onSelectVariety(lines, variety)
                            }
                          />
                        ) : (
                          <span
                            tabIndex={
                              varietyReview && !disabled ? 0 : undefined
                            }
                            aria-describedby={
                              varietyReview && reasonId("ITEM_NAME")
                            }
                            className="focus-visible:outline-none"
                          >
                            <VarietyName
                              name={group.itemName || "품종 미확인"}
                              genus={group.genus}
                              genusClassName={wideOnlyClassName}
                            />
                          </span>
                        )}
                      </ReviewTd>
                      {field("spec", "등급")}
                      {field("unit", "단위")}
                      {field("boxes", "상자 수")}
                      {field("quantity", "수량", "font-semibold")}
                      {pricing ? (
                        <>
                          {field("unitPrice", "단가")}
                          <ReviewTd
                            review={amountReview}
                            reasonId={reasonId("AMOUNT")}
                            className={cn(
                              "border-l px-(--cell) text-right font-semibold tabular-nums",
                              !amountReview && "bg-panel",
                            )}
                          >
                            <span
                              tabIndex={
                                amountReview && !disabled ? 0 : undefined
                              }
                              aria-describedby={
                                amountReview && reasonId("AMOUNT")
                              }
                              className="focus-visible:outline-none"
                            >
                              {calculateSalesItemAmount(item).toLocaleString()}
                            </span>
                          </ReviewTd>
                        </>
                      ) : null}
                      <ReviewTd
                        review={reviewOf("ITEM_MEMO")}
                        reasonId={reasonId("ITEM_MEMO")}
                        className={fieldClassName}
                      >
                        <Input
                          aria-label="품목 메모"
                          aria-describedby={
                            reviewOf("ITEM_MEMO") && reasonId("ITEM_MEMO")
                          }
                          maxLength={1000}
                          disabled={disabled}
                          className={inputClassName}
                          placeholder={
                            slipVarietyTexts(item.itemName, item.genus)
                              ?.memoExample
                          }
                          title={item.memo || undefined}
                          value={item.memo}
                          onChange={(event) =>
                            onUpdateItem(index, "memo", event.target.value)
                          }
                        />
                      </ReviewTd>
                      {allocating &&
                      onConnectGroups &&
                      item.allocations.length === 0 ? (
                        <td className="border-l px-1 text-center">
                          <SalesOrchidGroupSearchSelect
                            label="묶음 연결"
                            buttonClassName={connectClassName}
                            initialKeyword={group.itemName}
                            disabled={disabled}
                            selectedIds={selectedIds}
                            onSelect={(chosen) =>
                              onConnectGroups(lines, chosen)
                            }
                          />
                        </td>
                      ) : allocating ? (
                        <td className="border-l p-0">
                          <AllocationButton
                            item={item}
                            open={open}
                            controls={`${tableId}-${index}`}
                            disabled={disabled}
                            onToggle={() =>
                              setOpened((rows) =>
                                open
                                  ? rows.filter((value) => value !== index)
                                  : [...rows, index],
                              )
                            }
                          />
                        </td>
                      ) : null}
                      <td className="border-l px-0.5 text-right whitespace-nowrap @min-[48rem]:px-1">
                        {editable &&
                        group.itemName &&
                        row === group.rows.length - 1 ? (
                          <LineAction
                            disabled={disabled}
                            onClick={() => addLine(index)}
                          >
                            줄 추가
                          </LineAction>
                        ) : null}
                        {editable && (allocating || form.items.length > 1) ? (
                          <button
                            type="button"
                            title="품목 제거"
                            aria-label="품목 제거"
                            disabled={disabled}
                            className="inline-grid h-8 w-7 place-items-center rounded-sm align-middle text-muted-foreground hover:bg-panel hover:text-destructive focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none disabled:opacity-60 @min-[48rem]:w-8"
                            onClick={() => removeLine(index)}
                          >
                            <X className="size-4" aria-hidden="true" />
                          </button>
                        ) : null}
                      </td>
                    </tr>
                    {open ? (
                      <AllocationRows
                        id={`${tableId}-${index}`}
                        index={index}
                        item={item}
                        rest={columns - 7}
                        columns={columns}
                        disabled={disabled}
                        connect={
                          onConnectGroups ? (
                            <SalesOrchidGroupSearchSelect
                              label="묶음 더 연결"
                              buttonClassName={connectClassName}
                              initialKeyword={group.itemName}
                              disabled={disabled}
                              selectedIds={selectedIds}
                              onSelect={(chosen) =>
                                onConnectGroups(lines, chosen)
                              }
                            />
                          ) : null
                        }
                        onAutomatic={() => onAutomaticAllocation(index)}
                        onReset={() => onResetAllocation(index)}
                        onChange={(allocationIndex, value) =>
                          onAllocationChange(
                            index,
                            allocationIndex,
                            "quantity",
                            value,
                          )
                        }
                        onRemoveGroup={removeGroup}
                      />
                    ) : null}
                  </Fragment>
                );
              })}
              {form.recordOnly ? (
                <VarietyHint group={group} columns={columns} />
              ) : null}
            </tbody>
          ))}
          {editable && form.recordOnly ? (
            <tbody>
              <tr>
                <td colSpan={columns} className="p-0">
                  <button
                    type="button"
                    disabled={disabled}
                    className="h-9.5 w-full text-sm font-semibold text-primary-strong hover:bg-panel focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none focus-visible:ring-inset disabled:opacity-60"
                    onClick={({ currentTarget }) => {
                      onAddItem(-1);
                      // The new line pushes the button down: keep it under the pointer's reach.
                      requestAnimationFrame(() =>
                        currentTarget.scrollIntoView({ block: "nearest" }),
                      );
                    }}
                  >
                    + 품종 추가
                  </button>
                </td>
              </tr>
            </tbody>
          ) : null}
        </table>
      </div>
    </CardFields>
  );
}

function ReviewTd({
  review,
  reasonId,
  className,
  children,
}: {
  review?: InputReview;
  reasonId: string;
} & Pick<ComponentPropsWithoutRef<"td">, "className" | "children">) {
  const cell = useReviewCell(review);
  return (
    <td {...cell} className={cn(className, cell.className)}>
      {children}
      <ReviewReason id={reasonId} review={review} />
    </td>
  );
}

/** What to write in the memo when the name alone does not say which flower it is. */
function VarietyHint({
  group,
  columns,
}: {
  group: SalesItemGroup;
  columns: number;
}) {
  const hint = slipVarietyTexts(group.itemName, group.genus)?.hint;
  return hint ? (
    <tr>
      <td />
      <td
        colSpan={columns - 1}
        className="h-8 border-l px-(--cell) text-meta text-muted-foreground"
      >
        {hint}
      </td>
    </tr>
  ) : null;
}

function Head({
  right = false,
  required = false,
  children,
}: {
  right?: boolean;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <th scope="col" className={right ? "text-right" : undefined}>
      {children}
      {required ? (
        <span aria-hidden="true" className="ml-0.5 text-destructive">
          *
        </span>
      ) : null}
    </th>
  );
}

function LineAction({
  disabled,
  label,
  onClick,
  children,
}: {
  disabled: boolean;
  label?: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      className="h-8 rounded-sm px-1 align-middle text-meta text-primary-strong hover:bg-panel focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none disabled:opacity-60 @min-[48rem]:px-1.5"
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/** How much of the quantity has a place to come from. Orange until it is all of it. */
function AllocationButton({
  item,
  open,
  controls,
  disabled,
  onToggle,
}: {
  item: SalesItemForm;
  open: boolean;
  controls: string;
  disabled: boolean;
  onToggle: () => void;
}) {
  const quantity = Number(item.quantity || 0);
  const allocated = calculateSalesItemAllocated(item);
  const matched = quantity > 0 && quantity === allocated;
  const groups = `${item.allocations.length}묶음 `;
  const amounts = `${allocated.toLocaleString()}/${quantity.toLocaleString()}`;
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={open ? controls : undefined}
      aria-label={`재고 배분 내역 ${groups}${amounts}${matched ? "" : " 수량과 다름"}`}
      disabled={disabled}
      className={cn(
        "flex min-h-9.5 w-full items-center gap-1 px-(--cell) text-left tabular-nums hover:bg-panel focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none focus-visible:ring-inset disabled:opacity-60",
        !matched && "font-semibold text-warning",
      )}
      onClick={onToggle}
    >
      <span className="min-w-0 flex-1">
        <span className={wideOnlyClassName}>{groups}</span>
        {amounts}
      </span>
      <ChevronDown
        aria-hidden="true"
        className={cn(
          "size-4 shrink-0 text-foreground-subtle transition-transform motion-reduce:transition-none",
          open && "rotate-180",
        )}
      />
    </button>
  );
}

/** The groups an item comes from. Their amounts stand under its quantity. */
function AllocationRows({
  id,
  index,
  item,
  rest,
  columns,
  disabled,
  connect,
  onAutomatic,
  onReset,
  onChange,
  onRemoveGroup,
}: {
  id: string;
  /** Of the item. */
  index: number;
  item: SalesItemForm;
  /** Columns between the quantity and the last one. */
  rest: number;
  columns: number;
  disabled: boolean;
  /** A button for more groups. */
  connect?: ReactNode;
  onAutomatic: () => void;
  onReset: () => void;
  onChange: (allocationIndex: number, value: string) => void;
  onRemoveGroup: (id: string) => void;
}) {
  if (item.allocations.length === 0)
    return (
      <tr id={id}>
        <td className="bg-panel" />
        <td
          colSpan={columns - 1}
          className="h-9 bg-panel px-(--cell) text-muted-foreground"
        >
          이 품종의 난 묶음을 먼저 선택하세요.
        </td>
      </tr>
    );
  return item.allocations.map((allocation, allocationIndex) => (
    <tr
      key={allocation.orchidGroupId}
      id={allocationIndex === 0 ? id : undefined}
      data-sales-allocation={index}
      className="[&>td]:bg-panel"
    >
      <td />
      <td colSpan={4} className="h-9 px-(--cell)">
        <span className="flex items-center justify-between gap-3">
          <span className="min-w-0">{allocation.locationLabel}</span>
          <span className="shrink-0 text-muted-foreground tabular-nums">
            가용 {allocation.availableQuantity.toLocaleString()}분 중
          </span>
        </span>
      </td>
      <td className={cn("bg-white!", fieldClassName)}>
        <Input
          type="number"
          min={0}
          aria-label={`${allocation.varietyName} ${allocation.locationLabel} 배분 수량`}
          disabled={disabled}
          className={cn(inputClassName, "h-9 text-right")}
          value={allocation.quantity}
          onChange={(event) => onChange(allocationIndex, event.target.value)}
        />
      </td>
      <td colSpan={rest} className="border-l px-(--cell)">
        {allocationIndex === 0 ? (
          <span className="flex flex-wrap gap-1.5 py-1 @min-[48rem]:gap-2">
            <Button
              variant="outline"
              className="h-7 px-2.5 text-meta @max-[48rem]:lg:px-1.5"
              disabled={disabled}
              onClick={onAutomatic}
            >
              자동 배분
            </Button>
            <Button
              variant="outline"
              className="h-7 px-2.5 text-meta @max-[48rem]:lg:px-1.5"
              disabled={disabled}
              onClick={onReset}
            >
              배분 초기화
            </Button>
            {connect}
          </span>
        ) : null}
      </td>
      <td className="px-1 text-right">
        <LineAction
          label={`${allocation.locationLabel} 난 묶음 빼기`}
          disabled={disabled}
          onClick={() => onRemoveGroup(allocation.orchidGroupId)}
        >
          빼기
        </LineAction>
      </td>
    </tr>
  ));
}
