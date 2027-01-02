import type { StatusBadgeTone } from "@/shared/ui/StatusBadge";
import type { InboundRecord, InboundRecordUpdatePayload } from "../model/types";

export {
  INBOUND_STATUS_LABELS,
  INBOUND_TYPE_LABELS,
} from "@/entities/farm/inboundLabels";

export function inboundStatusTone(
  status: InboundRecord["status"],
): StatusBadgeTone {
  if (status === "CANCELED") return "gray";
  return status === "PLACED" ? "green" : "blue";
}

export function createInboundEditForm(
  record: InboundRecord,
): InboundRecordUpdatePayload {
  return {
    inboundDate: record.inboundDate,
    estimatedQuantity: record.estimatedQuantity ?? undefined,
    tempLocation: record.tempLocation ?? undefined,
    pottingDueDate: record.pottingDueDate ?? undefined,
    worker: record.worker ?? undefined,
    memo: record.memo ?? undefined,
  };
}

export function toNumber(value: string) {
  if (!value.trim()) return undefined;
  return Number(value);
}

export function toOptionalNumber(value: string) {
  if (!value.trim()) return undefined;
  return Number(value);
}
