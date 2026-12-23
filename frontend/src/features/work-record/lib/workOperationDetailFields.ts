import {
  INBOUND_STATUS_LABELS,
  INBOUND_TYPE_LABELS,
} from "@/entities/farm/inboundLabels";
import { formatPlacementType } from "@/entities/farm/placementTypes";

export type WorkOperationDetailField = {
  key: string;
  label: string;
  value: string;
};

type Field = {
  label: string;
  /** Null hides the field. Without it the value shows as entered. */
  format?: (value: unknown) => string | null;
};

const quantity = (value: unknown) => {
  const number = typeof value === "string" ? Number(value.trim()) : value;
  return typeof number === "number" && Number.isFinite(number)
    ? `${number.toLocaleString("ko-KR")}분`
    : plainText(value);
};

const count = (unit: string) => (value: unknown) => {
  const number = Array.isArray(value) ? value.length : Number(value);
  return Number.isFinite(number)
    ? `${number.toLocaleString("ko-KR")}${unit}`
    : null;
};

const label = (labels: Record<string, string>) => (value: unknown) =>
  labels[String(value)] ?? null;

/** The details a person can read, in display order. Every other key is internal and hidden. */
const FIELDS: Record<string, Field> = {
  genus: { label: "속명" },
  varietyName: { label: "품종" },
  inboundType: { label: "입고 유형", format: label(INBOUND_TYPE_LABELS) },
  status: { label: "입고 상태", format: label(INBOUND_STATUS_LABELS) },
  materialName: { label: "자재명" },
  dilutionRatio: { label: "희석 배수" },
  quantity: { label: "사용량" },
  estimatedQuantity: { label: "예상 수량", format: quantity },
  actualQuantity: { label: "실제 수량", format: quantity },
  inputQuantity: { label: "투입 수량", format: quantity },
  lossQuantity: { label: "손실 수량", format: quantity },
  increaseQuantity: { label: "증식 수량", format: quantity },
  totalDiscardQuantity: { label: "폐기 수량", format: quantity },
  discardQuantity: { label: "폐기 수량", format: quantity },
  discardedQuantity: { label: "폐기 수량", format: quantity },
  bottleCount: { label: "병 수", format: count("병") },
  trayCount: { label: "판수", format: count("판") },
  potSize: { label: "화분 크기" },
  ageYear: { label: "년생" },
  growthStage: { label: "생육 단계" },
  placementType: {
    label: "배치 규격",
    format: (value) =>
      typeof value === "string" ? formatPlacementType(value) : null,
  },
  tempLocation: { label: "임시 위치" },
  pottingDueDate: { label: "포트 예정일" },
  rowCount: { label: "생성 예정", format: count("건") },
  resultCount: { label: "결과 난 묶음", format: count("개") },
  createdCount: { label: "생성된 난 묶음", format: count("개") },
  createdOrchidGroupIds: { label: "생성된 난 묶음", format: count("개") },
  reason: { label: "사유" },
  cancelReason: { label: "취소 사유" },
};

/**
 * What the overview shows of an operation's stored details. The stored keys also hold internal
 * ids and codes, so only known keys show and a value nobody can read hides its field.
 */
export function workOperationDetailFields(
  details: Record<string, unknown> | null | undefined,
  labelFor: (key: string, defaultLabel: string) => string = (_, text) => text,
): WorkOperationDetailField[] {
  if (!details) return [];
  const fields: WorkOperationDetailField[] = [];
  for (const [key, field] of Object.entries(FIELDS)) {
    const raw = details[key];
    if (raw == null || raw === "") continue;
    const value = (field.format ?? plainText)(raw);
    if (value == null) continue;
    const name = labelFor(key, field.label);
    // The same fact can be stored under two keys.
    if (fields.some((item) => item.label === name && item.value === value))
      continue;
    fields.push({ key, label: name, value });
  }
  return fields;
}

function plainText(value: unknown): string | null {
  if (typeof value === "number") return value.toLocaleString("ko-KR");
  if (typeof value === "string") {
    const text = value.trim();
    // A code such as LEGACY_RECORDED_SOURCE_ALLOCATION; short product names keep showing.
    if (!text || /^[A-Z0-9]+(_[A-Z0-9]+)+$/.test(text)) return null;
    return text;
  }
  if (isDateParts(value))
    return value
      .slice(0, 3)
      .map((part) => String(part).padStart(2, "0"))
      .join("-");
  return null;
}

/** Dates are stored as [2026, 8, 14] in some records. */
function isDateParts(value: unknown): value is number[] {
  return (
    Array.isArray(value) &&
    value.length >= 3 &&
    value.every((part) => Number.isInteger(part)) &&
    value[0] >= 1900 &&
    value[1] >= 1 &&
    value[1] <= 12 &&
    value[2] >= 1 &&
    value[2] <= 31
  );
}
