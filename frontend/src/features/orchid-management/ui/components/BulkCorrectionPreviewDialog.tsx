"use client";

import { cn } from "@/shared/lib/cn";
import {
  DialogFrame,
  DialogTable,
  RowNo,
  RowNoHead,
} from "@/shared/ui/DialogFrame";
import type { OrchidGroup, VarietyOption } from "@/entities/farm/types";
import type { OrchidGroupBatchUpdateItem } from "../../model/types";
import { Button } from "@/shared/ui/primitives/button";

export default function BulkCorrectionPreviewDialog({
  items,
  orchidGroups,
  selectedVariety,
  saving,
  errorMessage,
  onCancel,
  onConfirm,
}: {
  items: OrchidGroupBatchUpdateItem[];
  orchidGroups: OrchidGroup[];
  selectedVariety: VarietyOption | null;
  saving: boolean;
  errorMessage: string | null;
  onCancel: () => void;
  onConfirm: () => Promise<boolean>;
}) {
  const originals = new Map(orchidGroups.map((group) => [group.id, group]));

  return (
    <DialogFrame
      title="일괄 보정 대상 확인"
      context={`난 묶음 ${items.length}개 · 주황색 값만 바뀝니다.`}
      width="max-w-5xl"
      phoneBack="일괄 보정"
      saving={saving}
      error={errorMessage}
      closeLabel="돌아가기"
      actions={
        <Button disabled={saving} onClick={() => void onConfirm()}>
          {saving ? "저장 중..." : "보정 저장"}
        </Button>
      }
      onClose={onCancel}
    >
      <DialogTable stickyHead className="min-w-[58rem]">
        <thead>
          <tr>
            <RowNoHead />
            <th>난 묶음</th>
            <th>품종</th>
            <th className="text-right">수량</th>
            <th className="text-right">년생</th>
            <th>화분</th>
            <th>상태</th>
            <th>배치 규격</th>
            <th>메모</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, index) => {
            const before = originals.get(item.orchidGroupId);
            if (!before) return null;
            return (
              <tr key={item.orchidGroupId}>
                <RowNo index={index} />
                <td className="whitespace-nowrap">
                  <b>#{before.id}</b>{" "}
                  <span className="text-meta text-muted-foreground">
                    {before.houseNumber}동 {before.physicalBedNumber}다이
                  </span>
                </td>
                <ChangeCell
                  before={before.varietyName}
                  after={resolveVarietyName(
                    item.update.varietyId,
                    orchidGroups,
                    selectedVariety,
                  )}
                  changed={before.varietyId !== item.update.varietyId}
                />
                <ChangeCell
                  right
                  before={before.quantity}
                  after={item.update.quantity}
                />
                <ChangeCell
                  right
                  before={before.ageYear ?? "-"}
                  after={item.update.ageYear ?? "-"}
                />
                <ChangeCell
                  before={before.potSize ?? "-"}
                  after={item.update.potSize ?? "-"}
                />
                <ChangeCell before={before.status} after={item.update.status} />
                <ChangeCell
                  before={before.placementType ?? "-"}
                  after={item.update.placementType ?? "-"}
                />
                <ChangeCell
                  before={before.memo ?? "-"}
                  after={item.update.memo ?? "-"}
                />
              </tr>
            );
          })}
        </tbody>
      </DialogTable>
    </DialogFrame>
  );
}

function ChangeCell({
  before,
  after,
  changed = String(before) !== String(after),
  right = false,
}: {
  before: string | number;
  after: string | number;
  changed?: boolean;
  right?: boolean;
}) {
  if (!changed) {
    return (
      <td className={cn("text-muted-foreground", right && "text-right")}>
        {before}
      </td>
    );
  }

  return (
    <td className={cn("bg-warning-soft", right && "text-right")}>
      <span className="sr-only">변경: </span>
      <del className="text-meta text-muted-foreground">{before}</del>{" "}
      <b className="font-semibold text-warning">→ {after}</b>
    </td>
  );
}

function resolveVarietyName(
  varietyId: number,
  groups: OrchidGroup[],
  selectedVariety: VarietyOption | null,
) {
  if (selectedVariety?.id === varietyId) return selectedVariety.name;
  return (
    groups.find((group) => group.varietyId === varietyId)?.varietyName ??
    `품종 #${varietyId}`
  );
}
