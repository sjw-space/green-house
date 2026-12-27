import type { SalesSlipPhotoExtraction } from "../api/types";

type Correction = NonNullable<SalesSlipPhotoExtraction["corrections"]>[number];
type Item = NonNullable<SalesSlipPhotoExtraction["items"]>[number];

export type SalesCorrectionLine = {
  title: string;
  raw: string;
  value: string;
  basis: string;
};

const itemFields: Partial<
  Record<NonNullable<Correction["field"]>, [label: string, key: keyof Item]>
> = {
  ITEM_NAME: ["품종", "itemName"],
  GENUS: ["속", "genus"],
  GRADE: ["등급", "spec"],
  UNIT: ["단위", "unit"],
  BOXES: ["상자 수", "boxes"],
  QUANTITY: ["수량", "quantity"],
  UNIT_PRICE: ["단가", "unitPrice"],
  AMOUNT: ["금액", "calculatedAmount"],
  ITEM_MEMO: ["품목 메모", "memo"],
};

/** What the photo says next to what the server filled in, kept as it was at reading time. */
export function salesCorrectionLines(
  result: SalesSlipPhotoExtraction,
): SalesCorrectionLine[] {
  return (result.corrections ?? []).flatMap((correction) => {
    const target = correction.field && itemFields[correction.field];
    const item = result.items?.[correction.itemIndex ?? -1];
    if (!target || !item) return [];
    const value = item[target[1]];
    return [
      {
        title: `${correction.itemIndex! + 1}번째 품목 ${target[0]}`,
        raw: correction.rawValue || "빈칸",
        value:
          typeof value === "number"
            ? value.toLocaleString("ko-KR")
            : String(value || "빈칸"),
        basis: correction.basis ?? "",
      },
    ];
  });
}
