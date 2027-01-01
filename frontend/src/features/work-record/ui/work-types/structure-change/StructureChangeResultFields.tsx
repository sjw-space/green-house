import { Plus, Trash2 } from "lucide-react";
import type { House, OrchidGroup } from "@/entities/farm/types";
import type {
  FarmPlacementReference,
  FarmPlacementSelection,
} from "@/entities/farm/model/placement";
import { FarmPlacementField } from "@/entities/farm/ui/FarmPlacementPicker";
import { POT_SIZE_OPTIONS } from "@/entities/farm/potSizes";
import { TextField } from "../../common/FormFields";
import {
  resultReferencePlacements,
  sourceReferencePlacements,
  type AvailableSource,
  type ResultPurpose,
  type ResultRow,
  type StructureChangeOperation,
} from "../../../model/work-types/structure-change/structureChangeExecutionModel";
import { DialogNotice, DialogSection } from "@/shared/ui/DialogFrame";
import { FormField } from "@/shared/ui/FormField";
import { CardFields, CardRow } from "@/shared/ui/CardFields";
import { Button } from "@/shared/ui/primitives/button";
import { useMarkEntered } from "@/shared/ui/primitives/dialog";
import { NativeSelect } from "@/shared/ui/primitives/native-select";

export function StructureChangeResultFields({
  commonAgeYear,
  commonPotSize,
  houses,
  inputQuantities,
  operation,
  orchidGroups,
  releasedPlacements,
  hiddenOtherVarietySourceIds,
  rows,
  otherVarietyReferences,
  savedResultReferences,
  selectedSources,
  onAdd,
  onChange,
  onRemove,
  onSetAllAgeYears,
  onSetAllPotSizes,
}: {
  commonAgeYear: string;
  commonPotSize: string;
  houses: House[];
  inputQuantities: Record<number, string>;
  operation: StructureChangeOperation;
  orchidGroups: OrchidGroup[];
  releasedPlacements: Record<number, FarmPlacementSelection | null | undefined>;
  hiddenOtherVarietySourceIds: number[];
  rows: ResultRow[];
  otherVarietyReferences: FarmPlacementReference[];
  savedResultReferences: FarmPlacementReference[];
  selectedSources: AvailableSource[];
  onAdd: () => void;
  onChange: (key: string, patch: Partial<ResultRow>) => void;
  onRemove: (row: ResultRow) => void;
  onSetAllAgeYears: (ageYear: string) => void;
  onSetAllPotSizes: (potSize: string) => void;
}) {
  const markEntered = useMarkEntered();
  const movement = operation.workTypeCode === "MOVEMENT";
  const excludedSourceIds = selectedSources
    .map(({ group }) => group.id)
    .filter((sourceId) => {
      const source = orchidGroups.find((group) => group.id === sourceId);
      return (
        source != null &&
        (Number(inputQuantities[sourceId]) === source.quantity ||
          releasedPlacements[sourceId] != null)
      );
    });
  const sourceReferences = sourceReferencePlacements(selectedSources);

  return (
    <>
      <DialogSection
        title={movement ? "이동 대상과 위치" : "결과 난 묶음"}
        action={
          <Button
            variant="ghost"
            size="sm"
            className="h-7 gap-1 px-2 text-primary-strong max-lg:h-10"
            onClick={() => {
              markEntered();
              onAdd();
            }}
          >
            <Plus className="h-3 w-3" aria-hidden="true" />
            {movement ? "이동 대상 추가" : "결과 분리"}
          </Button>
        }
      >
        <DialogNotice>
          {movement
            ? "이동할 수량과 위치를 지정하세요. 선별 대상과 이동 수량의 차이는 이동 후 잔여 난 폐기 작업으로 기록됩니다."
            : "원본별 속성·수량·현재 배치를 기본값으로 추론했습니다."}
        </DialogNotice>
        {!movement ? (
          <CardFields>
            <CardRow columns={2}>
              <FormField label="전체 결과 화분 크기">
                <NativeSelect
                  value={commonPotSize}
                  onChange={(event) => onSetAllPotSizes(event.target.value)}
                >
                  <option value="">결과별 설정</option>
                  {POT_SIZE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </NativeSelect>
              </FormField>
              <TextField
                label="전체 결과 시작 년생"
                type="number"
                value={commonAgeYear}
                onChange={onSetAllAgeYears}
              />
            </CardRow>
          </CardFields>
        ) : null}
      </DialogSection>
      {rows.map((row, index) => (
        <ResultRowFields
          excludeOrchidGroupIds={excludedSourceIds}
          houses={houses}
          hiddenOrchidGroupIds={hiddenOtherVarietySourceIds}
          index={index}
          key={row.key}
          operation={operation}
          referencePlacements={[
            ...sourceReferences,
            ...savedResultReferences,
            ...otherVarietyReferences,
            ...resultReferencePlacements(rows, row.key),
          ]}
          removable={rows.length > 1}
          row={row}
          onChange={(patch) => onChange(row.key, patch)}
          onRemove={() => {
            markEntered();
            onRemove(row);
          }}
        />
      ))}
    </>
  );
}

function ResultRowFields({
  excludeOrchidGroupIds,
  houses,
  hiddenOrchidGroupIds,
  index,
  operation,
  referencePlacements,
  removable,
  row,
  onChange,
  onRemove,
}: {
  excludeOrchidGroupIds: number[];
  houses: House[];
  hiddenOrchidGroupIds: number[];
  index: number;
  operation: Pick<StructureChangeOperation, "workTypeCode" | "workType">;
  referencePlacements: FarmPlacementReference[];
  removable: boolean;
  row: ResultRow;
  onChange: (patch: Partial<ResultRow>) => void;
  onRemove: () => void;
}) {
  const movement = operation.workTypeCode === "MOVEMENT";

  return (
    <DialogSection
      title={movement ? `이동 대상 ${index + 1}` : `결과 ${index + 1}`}
      action={
        removable ? (
          <button
            className="inline-flex items-center gap-1 text-xs font-semibold text-destructive max-lg:min-h-9"
            type="button"
            onClick={onRemove}
          >
            {operation.workTypeCode === "MERGE"
              ? "다른 결과에 합치기"
              : movement
                ? "다른 이동 대상에 합치기"
                : "결과 합치기"}
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null
      }
    >
      <CardFields>
        <CardRow>
          <FarmPlacementField
            dialogDescription={
              movement
                ? "난 묶음을 옮길 새 위치를 지정하세요."
                : "자동 선택된 위치를 확인하거나 결과 난 묶음의 새 위치를 지정하세요."
            }
            dialogTitle={`${operation.workType} ${movement ? "대상" : "결과"} ${index + 1} 배치 위치`}
            fieldLabel={movement ? "이동할 배치" : "결과 배치"}
            excludeOrchidGroupIds={excludeOrchidGroupIds}
            hiddenOrchidGroupIds={hiddenOrchidGroupIds}
            houses={houses}
            referencePlacements={referencePlacements}
            value={row.placement}
            onChange={(placement) =>
              onChange({ placement, placementConfigured: true })
            }
          />
        </CardRow>
        <CardRow columns={2}>
          <TextField
            label={movement ? "이동 수량" : "결과 수량"}
            selectOnFocus={!movement}
            type="number"
            value={row.quantity}
            onChange={(quantity) => onChange({ quantity, autoQuantity: false })}
          />
          {movement ? null : (
            <>
              <FormField label="화분 크기">
                <NativeSelect
                  value={row.potSize}
                  onChange={(event) =>
                    onChange({ potSize: event.target.value })
                  }
                >
                  {POT_SIZE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </NativeSelect>
              </FormField>
              <TextField
                label="시작 년생"
                type="number"
                value={row.ageYear}
                onChange={(ageYear) => onChange({ ageYear })}
              />
              <FormField label="결과 구분">
                <NativeSelect
                  value={row.purpose}
                  onChange={(event) =>
                    onChange({ purpose: event.target.value as ResultPurpose })
                  }
                >
                  <option value="NORMAL">일반 결과</option>
                  <option value="DIVIDE_CANDIDATE">분주 후보</option>
                  <option value="HELD">별도 보관</option>
                </NativeSelect>
              </FormField>
            </>
          )}
        </CardRow>
      </CardFields>
    </DialogSection>
  );
}
