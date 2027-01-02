import type { WorkTargetPreview } from "@/entities/farm/types";

export function getIncludedTargets(
  preview: WorkTargetPreview | null,
  excludedIds: Set<number>,
) {
  return (
    preview?.targets.filter(
      (target) =>
        target.orchidGroupId != null && !excludedIds.has(target.orchidGroupId),
    ) ?? []
  );
}
