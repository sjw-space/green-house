import { CardFields, CardLine, CardRow } from "@/shared/ui/CardFields";
import type { House } from "@/entities/farm/types";
import type { FarmPlacementSelection } from "@/entities/farm/model/placement";
import { FarmPlacementField } from "@/entities/farm/ui/FarmPlacementPicker";
import { DialogSection } from "@/shared/ui/DialogFrame";
import { TextField } from "../../common/FormFields";
import {
  sourceLocationLabel,
  sourcePositionLabel,
  type AvailableSource,
} from "../../../model/work-types/structure-change/structureChangeExecutionModel";
import { isStructureChangeSourceLocked } from "../../../model/work-types/structure-change/structureChangeExecutionPolicy";

export function StructureChangeSourceFields({
  availableSources,
  houses,
  inputQuantities,
  recordMode,
  releasedPlacements,
  selectedSourceIds,
  totalInput,
  onChangeInputQuantity,
  onChangeReleasedPlacement,
  onToggleSource,
}: {
  availableSources: AvailableSource[];
  houses: House[];
  inputQuantities: Record<number, string>;
  recordMode: boolean;
  releasedPlacements: Record<number, FarmPlacementSelection | null | undefined>;
  selectedSourceIds: Set<number>;
  totalInput: number;
  onChangeInputQuantity: (groupId: number, value: string) => void;
  onChangeReleasedPlacement: (
    groupId: number,
    placement: FarmPlacementSelection,
  ) => void;
  onToggleSource: (source: AvailableSource["group"]) => void;
}) {
  const sourceLocked = isStructureChangeSourceLocked(recordMode);

  return (
    <DialogSection
      title={
        <>
          이번 실행 원본{" "}
          <span className="font-normal text-muted-foreground max-lg:hidden">
            계획 잔여 수량을 기본 작업 수량으로 선택했습니다.
          </span>
        </>
      }
      action={
        <span className="shrink-0 text-sm font-semibold whitespace-nowrap tabular-nums">
          {selectedSourceIds.size}묶음 · {totalInput}분
        </span>
      }
    >
      <ul className="space-y-2">
        {availableSources.map(({ group, target }) => (
          <li key={group.id}>
            <CardFields>
              <CardRow columns={2}>
                <CardLine as="label">
                  <input
                    aria-label={`${group.varietyName} ${sourceLocationLabel(group)} 선택`}
                    className="size-4 shrink-0 accent-primary max-lg:size-5"
                    checked={selectedSourceIds.has(group.id)}
                    disabled={sourceLocked}
                    type="checkbox"
                    onChange={() => onToggleSource(group)}
                  />
                  <span className="min-w-0 leading-5">
                    <span className="block font-semibold">
                      {group.varietyName} · {sourceLocationLabel(group)}
                    </span>
                    <span className="block text-meta text-muted-foreground">
                      현재 {group.quantity}분 ·{" "}
                      {recordMode ? "기록 수량" : "계획 잔여"}{" "}
                      {target.remainingQuantity}분{sourcePositionLabel(group)}
                    </span>
                  </span>
                </CardLine>
                <TextField
                  disabled={sourceLocked}
                  label="작업 수량"
                  type="number"
                  value={inputQuantities[group.id] ?? ""}
                  onChange={(value) => onChangeInputQuantity(group.id, value)}
                />
              </CardRow>
              {selectedSourceIds.has(group.id) &&
              Number(inputQuantities[group.id]) < group.quantity &&
              group.startPosition != null &&
              group.endPosition != null ? (
                <CardRow>
                  <FarmPlacementField
                    buttonPlaceholder="원본 뒤쪽에서 비울 칸 선택"
                    dialogDescription="이번에 꺼내 작업할 수량만큼 원본 배치의 맨 뒤쪽 연속 구간을 선택하세요."
                    dialogTitle="원본에서 비울 자리"
                    excludeOrchidGroupIds={[group.id]}
                    fieldLabel="원본에서 비울 자리"
                    hint={
                      releasedPlacements[group.id]
                        ? "작업 수량 비율에 맞춰 뒤쪽 칸을 자동 선택했습니다. 실제로 비운 범위가 다르면 수정하세요."
                        : "고르지 않으면 원본은 지금 칸을 그대로 씁니다."
                    }
                    houses={houses}
                    value={releasedPlacements[group.id] ?? null}
                    onChange={(placement) =>
                      onChangeReleasedPlacement(group.id, placement)
                    }
                  />
                </CardRow>
              ) : null}
            </CardFields>
          </li>
        ))}
      </ul>
    </DialogSection>
  );
}
