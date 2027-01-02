"use client";

import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import type {
  FarmStatusOrchidGroupItem,
  FarmStatusOrchidGroupList,
  HouseStatusSummary,
} from "@/entities/farm/types";
import { ORCHID_STATUS_TONES } from "@/entities/farm/orchidBlock";
import { formatPlacementType } from "@/entities/farm/placementTypes";
import { OrchidStatusCounts } from "@/entities/farm/ui/OrchidStatusCounts";
import { PhoneRow } from "@/shared/ui/PhoneRow";
import { StatusBadge } from "@/shared/ui/StatusBadge";
import { createManagementHref } from "../../lib/managementHref";
import type { SelectedFarmStatusOrchidGroup } from "../../model/types";

/** What is picked on the map, in the panel over the lower half of a phone. */
export function SelectionSummaryPanel({
  selection,
  selectedOrchidGroup,
  selectedHouse,
  onSelectOrchidGroup,
}: {
  selection: FarmStatusOrchidGroupList | null;
  selectedOrchidGroup: SelectedFarmStatusOrchidGroup | null;
  selectedHouse: HouseStatusSummary | null;
  onSelectOrchidGroup: (group: SelectedFarmStatusOrchidGroup) => void;
}) {
  const items = selection?.items ?? [];
  const varietyCount = new Set(items.map((item) => item.varietyName)).size;
  const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b border-border px-3 pb-2">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-base font-semibold">
            {selection?.targetName ?? selectedHouse?.houseName ?? "선택 없음"}
          </h2>
          <p className="text-sm text-muted-foreground tabular-nums">
            {items.length}개 · 품종 {varietyCount}개 ·{" "}
            {totalQuantity.toLocaleString("ko-KR")}분
          </p>
          <p className="text-sm text-muted-foreground">
            <OrchidStatusCounts groups={items} />
          </p>
        </div>
        {/* The management screen shows the orchid groups to phones but does not edit them. */}
        <a
          className="inline-flex h-11 shrink-0 items-center rounded-sm border border-input bg-white px-3.5 text-[0.9375rem] text-foreground-subtle active:bg-panel"
          href={createManagementHref(selection, selectedHouse)}
        >
          관리에서 보기
        </a>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {selectedOrchidGroup ? (
          <SelectedOrchidDetail group={selectedOrchidGroup} />
        ) : items.length === 0 ? (
          <p className="px-3 py-4 text-[0.9375rem] text-muted-foreground">
            배치된 난 묶음이 없습니다.
          </p>
        ) : (
          <ol aria-label="난 묶음 목록">
            {items.map((item, index) => (
              <OrchidGroupRow
                key={item.orchidGroupId}
                index={index}
                item={item}
                onSelect={() => onSelectOrchidGroup(item)}
              />
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

function OrchidGroupRow({
  index,
  item,
  onSelect,
}: {
  index: number;
  item: FarmStatusOrchidGroupItem;
  onSelect: () => void;
}) {
  return (
    <li className="border-b border-border-subtle">
      <button
        type="button"
        className="flex min-h-14 w-full items-start gap-2 px-3 py-2 text-left active:bg-panel"
        onClick={onSelect}
      >
        <span
          aria-hidden="true"
          className="w-5.5 shrink-0 text-right text-sm leading-6 text-muted-foreground tabular-nums"
        >
          {index + 1}
        </span>
        <span className="min-w-0 flex-1">
          <PhoneRow
            title={item.varietyName}
            status={
              <StatusBadge tone={ORCHID_STATUS_TONES[item.statusCategory]}>
                {item.status}
              </StatusBadge>
            }
            sub={`${item.houseNumber}동 ${item.physicalBedName} ${item.bedZoneName}`}
            value={item.quantity.toLocaleString("ko-KR")}
            unit="분"
          />
        </span>
        <ChevronRight
          aria-hidden="true"
          className="mt-0.5 -mr-1 size-5 shrink-0 text-foreground-subtle"
        />
      </button>
    </li>
  );
}

function SelectedOrchidDetail({
  group,
}: {
  group: SelectedFarmStatusOrchidGroup;
}) {
  return (
    <div className="px-3 py-3">
      <div className="flex items-center gap-2">
        <h3 className="min-w-0 truncate text-xl leading-7 font-semibold">
          {group.varietyName}
        </h3>
        <StatusBadge tone={ORCHID_STATUS_TONES[group.statusCategory]}>
          {group.status}
        </StatusBadge>
      </div>
      <dl className="mt-1.5 grid gap-y-1.5">
        <Field label="속">{group.genus}</Field>
        <Field label="수량">{group.quantity.toLocaleString("ko-KR")}분</Field>
        <Field label="포트 크기">{group.potSize}</Field>
        <Field label="초기 년생">
          {group.ageYear == null ? null : `${group.ageYear}년생`}
        </Field>
        <Field label="칸">
          {group.startPosition == null
            ? null
            : `${group.startPosition + 1}-${group.endPosition ?? ""}`}
        </Field>
        <Field label="배치 규격">
          {formatPlacementType(group.placementType)}
        </Field>
        <Field label="메모">{group.memo}</Field>
      </dl>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  if (!children) return null;
  return (
    <div className="flex gap-2 leading-5.5">
      <dt className="w-22 shrink-0 text-sm leading-5.5 text-muted-foreground">
        {label}
      </dt>
      <dd className="min-w-0 flex-1 text-[0.9375rem] whitespace-pre-wrap tabular-nums">
        {children}
      </dd>
    </div>
  );
}
