import type { components } from "@/shared/api/generated/openapi";

export type SlipVarietyKind = Extract<
  components["schemas"]["SlipVarietyResponse"]["kind"],
  `SLIP_${string}`
>;

const TEXTS: Record<
  SlipVarietyKind,
  { note: string; hint?: string; memoExample?: string }
> = {
  SLIP_GENUS: { note: "품종 모름" },
  SLIP_MIXED: {
    note: "여러 품종",
    hint: "섞인 품종과 수량을 품목 메모에 적어 주세요.",
    memoExample: "예: 저녁놀 12, 노을빛 8",
  },
  SLIP_NAMELESS: {
    note: "이름 없는 꽃",
    hint: "꽃 색이나 특징을 품목 메모에 적어 주세요.",
    memoExample: "예: 노란 꽃, 향이 진함",
  },
};

/**
 * What a slip line says when it cannot name one variety. Lines keep only the name and the genus,
 * and no other variety can be registered under these names.
 */
export function slipVarietyKind(
  name: string,
  genus: string,
): SlipVarietyKind | null {
  if (!name || !genus) return null;
  if (name === genus) return "SLIP_GENUS";
  if (name === "혼합") return "SLIP_MIXED";
  return name === "무명" ? "SLIP_NAMELESS" : null;
}

export function slipVarietyTexts(name: string, genus: string) {
  const kind = slipVarietyKind(name, genus);
  return kind ? TEXTS[kind] : null;
}

/** The genus alone is not written twice. */
export function varietyLabel(name: string, genus: string) {
  return name === genus ? name : `${name} / ${genus}`;
}
