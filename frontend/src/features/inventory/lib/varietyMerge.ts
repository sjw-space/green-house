import type {
  VarietyMergePreview,
  VarietyMergeRecord,
  VarietyMergeSide,
} from "../model/types";

export type VarietyMergeEffect = {
  label: string;
  /** Left out when the value does not change. */
  before?: string;
  after: string;
};

/** The opened variety stays by default, unless the server refuses to keep it. */
export function readMergeSides(
  preview: VarietyMergePreview,
  keptChoice: number | null,
): { kept: VarietyMergeSide; merged: VarietyMergeSide } {
  const [first, second] = preview.varieties;
  const keepable = preview.varieties.filter((side) => side.keepable);
  const kept =
    keepable.find((side) => side.id === keptChoice) ?? keepable[0] ?? first;
  return { kept, merged: kept === first ? second : first };
}

export function mergeEffects(
  kept: VarietyMergeSide,
  merged: VarietyMergeSide,
): VarietyMergeEffect[] {
  const effects = [
    sum("난 묶음", kept.orchidGroupCount, merged.orchidGroupCount, "개"),
    sum("보유 수량", kept.quantity, merged.quantity, "분"),
    sum("전표 품목", kept.salesItemCount, merged.salesItemCount, "건"),
    sum("입고 기록", kept.inboundRecordCount, merged.inboundRecordCount, "건"),
  ];
  if (kept.name === merged.name) return effects;
  return [
    ...effects,
    { label: "별칭", after: `${merged.name} 추가` },
    { label: "경매 매칭 규칙", after: `${merged.name} → ${kept.name}` },
    { label: "지난 전표에 적힌 이름", after: `${merged.name} 그대로` },
  ];
}

/** The kept name is shown only when the variety was renamed after the merge. */
export function mergeRecordLine(
  record: VarietyMergeRecord,
  currentName: string,
): string {
  const target =
    record.keptName === currentName ? "" : ` (당시 이름 ${record.keptName})`;
  const moved = [
    count("난 묶음", record.orchidGroupCount, "개"),
    count("전표 품목", record.salesItemCount, "건"),
    count("입고", record.inboundRecordCount, "건"),
  ].filter(Boolean);
  return [
    `${record.mergedName}(${record.mergedGenus}, ${record.mergedCode}) 합침${target}`,
    moved.length ? moved.join(", ") : "옮긴 기록 없음",
    record.reason,
  ]
    .filter(Boolean)
    .join(" · ");
}

function sum(
  label: string,
  kept: number,
  merged: number,
  unit: string,
): VarietyMergeEffect {
  const after = `${(kept + merged).toLocaleString()}${unit}`;
  return merged
    ? { label, before: `${kept.toLocaleString()}${unit}`, after }
    : { label, after };
}

function count(label: string, value: number, unit: string) {
  return value ? `${label} ${value.toLocaleString()}${unit}` : "";
}
