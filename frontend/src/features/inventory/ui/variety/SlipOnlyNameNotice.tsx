import {
  searchedSlipName,
  type SlipVarietyKind,
} from "@/entities/farm/slipVariety";
import { withParticle } from "@/shared/lib/koreanParticle";
import type { VarietyLookup } from "../../model/types";

const TEXTS: Record<SlipVarietyKind, { use: string; next?: string }> = {
  SLIP_NAMELESS: {
    use: "이름 없는 꽃을 적는",
    next: "계속 기르는 꽃이면 새 품종 등록에서 ‘아직 이름이 없음’을 체크해 등록하세요.",
  },
  SLIP_MIXED: { use: "여러 품종을 섞어 적는" },
  SLIP_GENUS: { use: "품종을 모를 때 품종명으로 적는" },
};

/** Says why a name that slips use is missing from the list of varieties. */
export function SlipOnlyNameNotice({
  keyword,
  lookup,
}: {
  keyword: string;
  lookup: VarietyLookup;
}) {
  const searched = searchedSlipName(keyword, lookup.genera, lookup.slipNames);
  if (!searched) return null;
  const { name, kind } = searched;
  const { use, next } = TEXTS[kind];
  return (
    <p className="mt-2 rounded-md bg-info-soft px-3 py-2 text-sm break-keep text-info">
      {use} <strong>{name}</strong>
      {withParticle(name, "은/는").slice(name.length)} 전표에서만 쓰는 이름이라
      이 목록에 나오지 않습니다.{next ? ` ${next}` : null}
    </p>
  );
}
