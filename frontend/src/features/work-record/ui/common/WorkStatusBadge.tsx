import type { WorkOperation } from "@/entities/farm/types";
import { StatusBadge } from "@/shared/ui/StatusBadge";
import {
  operationStatusLabel,
  operationStatusTone,
} from "./workOperationLabels";

export function WorkStatusBadge({
  status,
}: {
  status: WorkOperation["status"];
}) {
  return (
    <StatusBadge tone={operationStatusTone(status)}>
      {operationStatusLabel(status)}
    </StatusBadge>
  );
}
