"use client";

import { Pin, PinOff, X } from "lucide-react";
import type { ReactNode } from "react";
import { formatPlacementType } from "@/entities/farm/placementTypes";
import { ORCHID_STATUS_TONES } from "@/entities/farm/orchidBlock";
import type {
  FarmStatusOrchidGroupList,
  FarmStatusTargetType,
  HouseStatusSummary,
} from "@/entities/farm/types";
import { OrchidGroupTable } from "@/entities/farm/ui/OrchidGroupTable";
import { OrchidStatusCounts } from "@/entities/farm/ui/OrchidStatusCounts";
import { cn } from "@/shared/lib/cn";
import { Button, buttonVariants } from "@/shared/ui/primitives/button";
import { StatusBadge } from "@/shared/ui/StatusBadge";
import { createManagementHref } from "../../lib/managementHref";
import type { SelectedFarmStatusOrchidGroup } from "../../model/types";

const TARGET_LABELS: Record<FarmStatusTargetType, string> = {
  HOUSE: "선택한 동",
  PHYSICAL_BED: "선택한 다이",
  BED_ZONE: "선택한 구역",
};

/** Wide screens: what is selected on the map, at its right. Phones: `SelectionSummaryPanel`. */
export function FarmSelectionSummary({
  pinned,
  selection,
  selectedHouse,
  selectedOrchidGroup,
  onBackToList,
  onClose,
  onSelectOrchidGroup,
  onTogglePin,
}: {
  pinned: boolean;
  selection: FarmStatusOrchidGroupList | null;
  selectedHouse: HouseStatusSummary | null;
  selectedOrchidGroup: SelectedFarmStatusOrchidGroup | null;
  onBackToList: () => void;
  onClose: () => void;
  onSelectOrchidGroup: (group: SelectedFarmStatusOrchidGroup) => void;
  onTogglePin: () => void;
}) {
  const items = selection?.items ?? [];
  const targetName =
    selection?.targetName ?? selectedHouse?.houseName ?? "선택 없음";

  return (
    <aside
      aria-label="선택 요약"
      className="absolute top-4 right-4 bottom-4 z-[1100] flex w-[24.5rem] flex-col overflow-hidden rounded-sm border border-input bg-white"
    >
      <div className="flex shrink-0 items-center gap-1.5 px-4 pt-2.5 pb-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-meta text-muted-foreground">
            {selectedOrchidGroup ? (
              [placeOf(selectedOrchidGroup), selectedOrchidGroup.genus]
                .filter(Boolean)
                .join(" · ")
            ) : (
              <>
                {selection ? TARGET_LABELS[selection.targetType] : "선택한 동"}
                {items.length > 0 ? (
                  <>
                    {" · "}
                    <OrchidStatusCounts groups={items} />
                  </>
                ) : null}
              </>
            )}
          </p>
          <div className="flex items-center gap-2">
            <h2
              className="line-clamp-2 text-xl font-semibold text-foreground"
              title={selectedOrchidGroup?.varietyName ?? targetName}
            >
              {selectedOrchidGroup?.varietyName ?? targetName}
            </h2>
            {selectedOrchidGroup ? (
              <StatusBadge
                size="compact"
                className="shrink-0 lg:px-1.5 lg:py-0.5"
                tone={ORCHID_STATUS_TONES[selectedOrchidGroup.statusCategory]}
              >
                {selectedOrchidGroup.status}
              </StatusBadge>
            ) : null}
          </div>
        </div>
        <a
          className={buttonVariants({ variant: "outline", size: "sm" })}
          href={createManagementHref(selection, selectedHouse)}
        >
          관리에서 수정
        </a>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label={pinned ? "패널 고정 해제" : "패널 고정"}
          aria-pressed={pinned}
          title={pinned ? "패널 고정 해제" : "패널 고정"}
          className={cn(pinned && "bg-accent hover:bg-accent")}
          onClick={onTogglePin}
        >
          {pinned ? (
            <PinOff aria-hidden="true" className="size-4" />
          ) : (
            <Pin aria-hidden="true" className="size-4" />
          )}
        </Button>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="상세 패널 닫기"
          title="닫기"
          onClick={onClose}
        >
          <X aria-hidden="true" className="size-4" />
        </Button>
      </div>

      {selectedOrchidGroup ? (
        <>
          <OrchidGroupDetail orchidGroup={selectedOrchidGroup} />
          <div className="shrink-0 border-t border-border px-4 py-2">
            <Button
              variant="outline"
              size="sm"
              className="max-w-full"
              onClick={onBackToList}
            >
              <span className="truncate">{targetName} 목록으로</span>
            </Button>
          </div>
        </>
      ) : (
        <>
          <dl className="mx-4 flex shrink-0 divide-x divide-border border-t border-border py-2">
            <Metric label="난 묶음" value={items.length} unit="개" />
            <Metric
              label="품종"
              value={new Set(items.map((item) => item.varietyName)).size}
              unit="개"
            />
            <Metric
              label="총 분"
              value={items.reduce((sum, item) => sum + item.quantity, 0)}
              unit="분"
            />
          </dl>
          <div className="flex min-h-0 flex-1 flex-col border-t border-border">
            <OrchidGroupTable
              label="난 묶음 목록"
              groups={items.map((item) => ({
                ...item,
                id: item.orchidGroupId,
              }))}
              detail="PLACE_IN_HOUSE"
              selectedIds={NO_IDS}
              empty="현재 선택한 범위에 배치된 난 묶음이 없습니다."
              onSelect={onSelectOrchidGroup}
            />
          </div>
        </>
      )}
    </aside>
  );
}

const NO_IDS: ReadonlySet<number> = new Set();

function OrchidGroupDetail({
  orchidGroup,
}: {
  orchidGroup: SelectedFarmStatusOrchidGroup;
}) {
  const { ageYear, endPosition, memo, placementType, potSize, startPosition } =
    orchidGroup;
  return (
    <dl className="min-h-0 flex-1 divide-y divide-border-subtle overflow-y-auto border-t border-border px-4 text-sm">
      <DetailRow label="수량">
        <span className="font-semibold tabular-nums">
          {orchidGroup.quantity.toLocaleString("ko-KR")}분
        </span>
      </DetailRow>
      <DetailRow label="초기 년생">
        {ageYear == null ? "-" : `${ageYear}년생`}
      </DetailRow>
      <DetailRow label="포트 크기">{potSize ?? "-"}</DetailRow>
      <DetailRow label="배치 규격">
        {formatPlacementType(placementType) ?? "-"}
      </DetailRow>
      <DetailRow label="칸">
        {startPosition == null && endPosition == null
          ? "-"
          : `${startPosition == null ? "?" : startPosition + 1}-${endPosition ?? "?"}칸`}
      </DetailRow>
      {memo ? (
        <DetailRow label="메모">
          <span className="whitespace-pre-wrap">{memo}</span>
        </DetailRow>
      ) : null}
    </dl>
  );
}

function DetailRow({
  children,
  label,
}: {
  children: ReactNode;
  label: string;
}) {
  return (
    <div className="flex min-h-9 gap-4 py-2">
      <dt className="w-22 shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 flex-1 break-words text-foreground">{children}</dd>
    </div>
  );
}

function Metric({
  label,
  unit,
  value,
}: {
  label: string;
  unit: string;
  value: number;
}) {
  return (
    <div className="min-w-0 flex-1 px-4 first:pl-0 last:pr-0">
      <dt className="text-meta text-muted-foreground">{label}</dt>
      <dd className="truncate text-sm text-foreground">
        <span className="text-lg leading-6 font-semibold tabular-nums">
          {value.toLocaleString("ko-KR")}
        </span>{" "}
        {unit}
      </dd>
    </div>
  );
}

function placeOf(group: SelectedFarmStatusOrchidGroup) {
  return `${group.houseNumber}동 ${group.physicalBedNumber}다이 ${group.bedZoneName}`;
}
