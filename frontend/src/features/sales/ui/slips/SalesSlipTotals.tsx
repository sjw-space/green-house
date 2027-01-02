import { hasNoSalesItems } from "../../lib/salesForm";
import type { SalesSlipForm } from "../../model/types";

/** Beside the buttons of a slip window: how much it is, and what is missing to save it. */
export function SalesSlipTotals({
  form,
  partner,
  totalAmount,
  missing,
}: {
  form: SalesSlipForm;
  /** Whose slip it is, where the window holds several. */
  partner?: string;
  totalAmount: number;
  missing: string | null;
}) {
  const noItems = hasNoSalesItems(form);
  const quantity = noItems
    ? 0
    : form.items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  return (
    <span className="flex flex-wrap items-baseline gap-x-4 text-sm text-foreground tabular-nums">
      {partner ? (
        <strong className="max-w-60 truncate font-semibold">{partner}</strong>
      ) : null}
      <span>
        {noItems ? 0 : form.items.length}건 · {quantity.toLocaleString()}분
      </span>
      {form.salesType === "AUCTION" ? null : (
        <span>
          합계{" "}
          <strong className="ml-0.5 text-lg leading-6 font-semibold">
            {totalAmount.toLocaleString()}원
          </strong>
        </span>
      )}
      {missing ? (
        <span
          role="status"
          className="ml-auto pr-1.5 text-meta text-muted-foreground"
        >
          {missing}
        </span>
      ) : null}
    </span>
  );
}
