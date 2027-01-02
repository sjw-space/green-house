"use client";

import { X } from "lucide-react";
import type { OrchidGroup } from "@/entities/farm/types";
import { Button } from "@/shared/ui/primitives/button";

export default function SelectedOrchidGroupsInfo({
  orchidGroups,
  onBulkCorrection,
  onCreateMovement,
  onCreateWork,
  onRemove,
}: {
  orchidGroups: OrchidGroup[];
  onBulkCorrection: () => void;
  onCreateMovement: () => void;
  onCreateWork: () => void;
  onRemove: (orchidGroupId: number) => void;
}) {
  const totalQuantity = orchidGroups.reduce(
    (sum, orchidGroup) => sum + orchidGroup.quantity,
    0,
  );
  const empty = orchidGroups.length === 0;

  return (
    <section
      className="flex h-15.25 shrink-0 items-center gap-4 border-t border-border px-4"
      data-testid="multi-selection-info"
    >
      <div className="shrink-0">
        <p className="text-meta text-muted-foreground">선택한 난 묶음</p>
        <p className="text-sm font-semibold whitespace-nowrap text-foreground tabular-nums">
          {orchidGroups.length}개 · {totalQuantity.toLocaleString("ko-KR")}분
        </p>
      </div>

      {empty ? (
        <p className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
          목록이나 배치도에서 난 묶음을 선택하세요.
        </p>
      ) : (
        <ul className="flex min-w-0 flex-1 gap-2 overflow-x-auto">
          {orchidGroups.map((orchidGroup) => (
            <li
              className="flex h-11 shrink-0 items-center gap-1 rounded-sm border border-map-selected bg-map-selected-soft pl-2.5"
              key={orchidGroup.id}
            >
              <div>
                <p className="text-sm leading-4.5 text-foreground">
                  <span className="font-semibold">
                    {orchidGroup.varietyName}
                  </span>{" "}
                  {orchidGroup.quantity}분
                </p>
                <p className="text-meta leading-4.5 text-foreground-subtle">
                  {orchidGroup.houseNumber}동 {orchidGroup.physicalBedNumber}
                  다이 {orchidGroup.bedZoneName}
                </p>
              </div>
              <button
                aria-label={`${orchidGroup.varietyName} 선택 해제`}
                className="flex size-8 items-center justify-center rounded-sm text-foreground-subtle outline-none hover:bg-white focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset"
                onClick={() => onRemove(orchidGroup.id)}
                type="button"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex shrink-0 items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={empty}
          onClick={onCreateWork}
        >
          작업 추가
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={empty}
          onClick={onCreateMovement}
        >
          자리 이동
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={empty}
          onClick={onBulkCorrection}
        >
          일괄 보정
        </Button>
        {/* Not built yet. */}
        <Button variant="destructive-outline" size="sm" disabled>
          일괄 삭제
        </Button>
      </div>
    </section>
  );
}
