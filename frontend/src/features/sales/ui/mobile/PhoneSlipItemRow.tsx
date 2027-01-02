import { ChevronRight } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import {
  calculateSalesItemAmount,
  salesItemProblem,
} from "../../lib/salesForm";
import type { SalesItemForm, SalesSlipForm } from "../../model/types";

/** "1동 1다이 왼쪽 외 2곳" */
export function itemPlace(item: SalesItemForm) {
  const [first, ...others] = item.allocations;
  if (!first) return "";
  return `${first.locationLabel}${others.length ? ` 외 ${others.length}곳` : ""}`;
}

const count = (value: string) => Number(value || 0).toLocaleString();

/** One item of a slip that is being written. Pressing it opens its fields. */
export function PhoneSlipItemRow({
  form,
  item,
  index,
  number,
  reasons,
  onOpen,
}: {
  form: SalesSlipForm;
  item: SalesItemForm;
  index: number;
  number: number;
  /** What has to be looked at. */
  reasons: string[];
  onOpen: () => void;
}) {
  const problem = salesItemProblem(form, item);
  const direct = form.salesType === "DIRECT";
  const quantity = `${count(item.quantity)}분`;
  const packing =
    item.unit && item.boxes
      ? `${count(item.unit)}분 × ${count(item.boxes)}상자`
      : item.boxes
        ? `${count(item.boxes)}상자`
        : "";
  return (
    <li className="border-b border-border-subtle">
      <button
        type="button"
        data-sales-item-index={index}
        className={cn(
          "flex min-h-16 w-full gap-2 px-3 py-2.5 text-left focus-visible:-outline-offset-2",
          reasons.length ? "bg-warning-soft" : "active:bg-panel",
        )}
        onClick={onOpen}
      >
        <span className="w-5.5 shrink-0 text-right text-sm leading-6 text-muted-foreground tabular-nums">
          {number}
        </span>
        <span className="min-w-0 flex-1 text-sm text-muted-foreground tabular-nums">
          <span className="flex items-baseline justify-between gap-2">
            <span className="min-w-0 truncate">
              <span
                className={cn(
                  "text-base",
                  item.itemName && "font-semibold text-foreground",
                )}
              >
                {item.itemName || "품종 없음"}
              </span>{" "}
              {item.itemName ? item.spec || "등급 없음" : null}
            </span>
            {problem ? (
              <span className="shrink-0 font-semibold text-warning">
                {problem}
              </span>
            ) : (
              <strong className="shrink-0 text-base font-semibold text-foreground">
                {direct
                  ? calculateSalesItemAmount(item).toLocaleString()
                  : count(item.quantity)}
                <span className="text-sm font-normal">
                  {direct ? "원" : "분"}
                </span>
              </strong>
            )}
          </span>
          <span className="flex items-baseline justify-between gap-2">
            <span className="shrink-0">
              {direct
                ? item.unitPrice
                  ? `${quantity} × ${count(item.unitPrice)}원`
                  : quantity
                : problem
                  ? quantity
                  : packing}
            </span>
            <span className="min-w-0 truncate">
              {form.recordOnly ? (direct ? packing : "") : itemPlace(item)}
            </span>
          </span>
          {item.memo ? (
            <span className="block truncate text-foreground-subtle">
              {item.memo}
            </span>
          ) : null}
          {reasons.length ? (
            <span className="block font-semibold break-keep text-warning">
              {reasons.join(" · ")}
            </span>
          ) : null}
        </span>
        <ChevronRight
          aria-hidden="true"
          className="mt-0.5 -mr-1 size-5 shrink-0 text-muted-foreground"
        />
      </button>
    </li>
  );
}
