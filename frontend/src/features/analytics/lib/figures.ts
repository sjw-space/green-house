import type { SalesPerformanceTotal } from "../model/types";
import {
  formatCompactWon,
  formatNumber,
  SALES_TYPE_LABELS,
} from "./salesPerformanceView";

/** 화면 위에 나란히 두는 합계 하나. 값이 없으면 `-`이고 단위를 쓰지 않는다. */
export type Figure = {
  label: string;
  value: string;
  unit: string;
  /** 값 옆이나 아래에 쓰는 설명. 빈 문구는 넣지 않는다. */
  notes: string[];
  /** 값을 그대로 믿으면 안 될 때 이름 옆에 쓴다. */
  badge?: string;
};

const NET_OF_COMMISSION_BADGE = "경매 수수료 차감 추정";

export function salesPerformanceFigures(
  total: SalesPerformanceTotal,
  netOfCommission: boolean,
): Figure[] {
  const byType = (total.bySalesType ?? []).filter(
    (row) => row.salesType != null,
  );
  const note = (value: (row: (typeof byType)[number]) => string) =>
    byType
      .map((row) => `${SALES_TYPE_LABELS[row.salesType!]} ${value(row)}`)
      .join(" · ");
  return [
    figure(
      "매출",
      total.amount ?? 0,
      "원",
      [note((row) => formatCompactWon(row.amount ?? 0))],
      netOfCommission,
    ),
    figure("판매 수량", total.quantity ?? 0, "분", ["경매는 낙찰 수량"]),
    figure("전표", total.slipCount ?? 0, "건", [
      note((row) => formatNumber(row.slipCount ?? 0)),
    ]),
    figure("평균 단가", total.averageUnitPrice, "원", ["매출 ÷ 판매 수량"]),
  ];
}

function figure(
  label: string,
  value: number | null | undefined,
  unit: string,
  notes: string[],
  netOfCommission = false,
): Figure {
  return {
    label,
    value: formatNumber(value),
    unit: value == null ? "" : unit,
    notes: present(notes),
    badge: netOfCommission ? NET_OF_COMMISSION_BADGE : undefined,
  };
}

function present(notes: string[]) {
  return notes.filter(Boolean);
}
