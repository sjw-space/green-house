import type { WorkOperation } from "@/entities/farm/types";
import { DetailField, DetailFields, DetailStats } from "@/shared/ui/DetailCard";
import {
  operationTotals,
  progressCounts,
} from "../../lib/workOperationDisplay";

/** Wide screens: the figures and the progress sit under the title, above the tabs. */
export function WorkOperationHeadSummary({
  operation,
}: {
  operation: WorkOperation;
}) {
  const totals = operationTotals(operation);
  return (
    <>
      <DetailStats
        items={[
          { label: "난 묶음", value: totals.orchidGroups, unit: "개" },
          { label: "입고 대상", value: totals.inbounds, unit: "건" },
          {
            label: "계획 수량",
            value: totals.quantity.toLocaleString(),
            unit: "분",
          },
          {
            label: "진행률",
            value: operation.progress.progressPercent,
            unit: "%",
          },
        ]}
      />
      <div data-detail-head>
        <DetailFields>
          <DetailField
            label="진행"
            value={progressCounts(operation.progress)}
            span="full"
          />
          <DetailField label="메모" value={operation.memo} span="full" />
        </DetailFields>
      </div>
    </>
  );
}
