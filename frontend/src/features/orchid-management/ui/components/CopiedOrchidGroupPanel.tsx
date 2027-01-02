import type { BedZone, OrchidGroup } from "@/entities/farm/types";
import { Button } from "@/shared/ui/primitives/button";

export default function CopiedOrchidGroupPanel({
  copiedOrchidGroup,
  resolvedZone,
  onClear,
  onPaste,
}: {
  copiedOrchidGroup: OrchidGroup;
  resolvedZone: BedZone | null;
  onClear: () => void;
  onPaste: () => void;
}) {
  return (
    <div className="flex h-9.5 shrink-0 items-center gap-1.5 rounded-sm border border-border pr-0.75 pl-2.5">
      <p className="min-w-0 flex-1 truncate text-sm text-foreground">
        복사함:{" "}
        <span className="font-semibold">{copiedOrchidGroup.varietyName}</span>{" "}
        {copiedOrchidGroup.quantity}분
      </p>
      <Button
        variant="outline"
        size="sm"
        disabled={!resolvedZone}
        title={resolvedZone ? undefined : "붙여넣을 구역을 먼저 선택하세요."}
        onClick={onPaste}
      >
        붙여넣기
      </Button>
      <Button variant="outline" size="sm" onClick={onClear}>
        지우기
      </Button>
    </div>
  );
}
