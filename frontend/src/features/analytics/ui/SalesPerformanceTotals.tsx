import { salesPerformanceFigures } from "../lib/figures";
import type { SalesPerformanceTotal } from "../model/types";
import { Figures } from "./Figures";

export function SalesPerformanceTotals({
  total,
  netOfCommission,
}: {
  total: SalesPerformanceTotal;
  netOfCommission: boolean;
}) {
  return (
    <Figures
      figures={salesPerformanceFigures(total, netOfCommission)}
      label="합계"
    />
  );
}
