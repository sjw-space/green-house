import type { House } from "@/entities/farm/types";
import type { InboundRecord, InboundRecordUpdatePayload } from "../model/types";

export {
  INBOUND_STATUS_LABELS,
  INBOUND_TYPE_LABELS,
} from "@/entities/farm/inboundLabels";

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

export function flattenZones(houses: House[]) {
  return houses.flatMap((house) =>
    house.physicalBeds.flatMap((bed) =>
      bed.bedZones.map((zone) => ({
        id: zone.id,
        label: `${house.number}동 ${bed.number}다이 ${zone.name}`,
      })),
    ),
  );
}

export function toNumber(value: string) {
  if (!value.trim()) return undefined;
  return Number(value);
}

export function toOptionalNumber(value: string) {
  if (!value.trim()) return undefined;
  return Number(value);
}

export function setQueryParam(
  params: URLSearchParams,
  key: string,
  value: FormDataEntryValue | null,
  emptyValue = "",
) {
  const normalized = typeof value === "string" ? value.trim() : "";

  if (!normalized || normalized === emptyValue) {
    params.delete(key);
    return;
  }

  params.set(key, normalized);
}
