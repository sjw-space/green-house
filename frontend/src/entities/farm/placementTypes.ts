export const PLACEMENT_TYPE_OPTIONS = [
  { value: "TRAY_12", label: "12구 트레이" },
  { value: "TRAY_15", label: "15구 트레이" },
  { value: "TRAY_20", label: "20구 트레이" },
  { value: "TRAY_24", label: "24구 트레이" },
  { value: "SINGLE_POT", label: "단독 화분" },
  { value: "HANGING", label: "행잉" },
  { value: "CUSTOM", label: "기타" },
] as const;

const CUSTOM_PREFIX = "CUSTOM:";

/** "15구 트레이" for a stored placement type; a value written by hand stays as it is. */
export function formatPlacementType(value: string | null | undefined) {
  const text = value?.trim();
  if (!text) return null;
  if (text.startsWith(CUSTOM_PREFIX))
    return text.slice(CUSTOM_PREFIX.length).trim() || "기타";
  return (
    PLACEMENT_TYPE_OPTIONS.find((option) => option.value === text)?.label ??
    text
  );
}
