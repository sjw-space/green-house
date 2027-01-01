"use client";

import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import type { OrchidGroup, VarietyOption } from "@/entities/farm/types";
import { isStandardPotSize, POT_SIZE_OPTIONS } from "@/entities/farm/potSizes";
import type { OrchidGroupBatchUpdateItem } from "../../model/types";
import MapSidePanel, { PanelWarning } from "./MapSidePanel";
import TextField, { MemoField, SelectField } from "./TextField";
import VarietySearchSelect from "./VarietySearchSelect";
import BulkCorrectionPreviewDialog from "./BulkCorrectionPreviewDialog";
import { Button } from "@/shared/ui/primitives/button";

type BulkField =
  | "varietyId"
  | "quantity"
  | "potSize"
  | "ageYear"
  | "status"
  | "placementType"
  | "memo";

export default function BulkOrchidGroupCorrectionPanel({
  errorMessage,
  orchidGroups,
  saving,
  onCancel,
  onSubmit,
}: {
  errorMessage: string | null;
  orchidGroups: OrchidGroup[];
  saving: boolean;
  onCancel: () => void;
  onSubmit: (items: OrchidGroupBatchUpdateItem[]) => Promise<boolean>;
}) {
  const first = orchidGroups[0];
  const initialKeep = useMemo(
    () =>
      new Set<BulkField>(
        (
          [
            "varietyId",
            "quantity",
            "potSize",
            "ageYear",
            "status",
            "placementType",
            "memo",
          ] as BulkField[]
        ).filter((field) => !allEqual(orchidGroups, field)),
      ),
    [orchidGroups],
  );
  const [keepFields, setKeepFields] = useState(initialKeep);
  const [selectedVariety, setSelectedVariety] = useState<VarietyOption | null>(
    first?.varietyId
      ? {
          id: first.varietyId,
          genus: first.genus ?? "",
          name: first.varietyName,
          defaultPotSize: null,
          active: true,
        }
      : null,
  );
  const [values, setValues] = useState(() => ({
    quantity: String(first?.quantity ?? 1),
    potSize: first?.potSize ?? "",
    ageYear: first?.ageYear == null ? "" : String(first.ageYear),
    status: first?.status ?? "정상",
    placementType: first?.placementType ?? "",
    memo: first?.memo ?? "",
  }));
  const [warningVisible, setWarningVisible] = useState(false);
  const [previewItems, setPreviewItems] = useState<
    OrchidGroupBatchUpdateItem[] | null
  >(null);

  function toggleKeep(field: BulkField) {
    setKeepFields((current) => {
      const next = new Set(current);
      if (next.has(field)) next.delete(field);
      else next.add(field);
      return next;
    });
    setWarningVisible(false);
  }

  function updateValue(field: keyof typeof values, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setWarningVisible(false);
  }

  function buildItems(): OrchidGroupBatchUpdateItem[] {
    return orchidGroups.map((orchidGroup) => ({
      orchidGroupId: orchidGroup.id,
      update: {
        varietyId: keepFields.has("varietyId")
          ? requireVarietyId(orchidGroup)
          : (selectedVariety?.id ?? requireVarietyId(orchidGroup)),
        quantity: keepFields.has("quantity")
          ? orchidGroup.quantity
          : Number(values.quantity),
        potSize: keepFields.has("potSize")
          ? orchidGroup.potSize
          : values.potSize || null,
        ageYear: keepFields.has("ageYear")
          ? orchidGroup.ageYear
          : values.ageYear
            ? Number(values.ageYear)
            : null,
        status: keepFields.has("status") ? orchidGroup.status : values.status,
        placementType: keepFields.has("placementType")
          ? orchidGroup.placementType
          : values.placementType || null,
        trayCount: orchidGroup.trayCount,
        splitPlacementAllowed: orchidGroup.splitPlacementAllowed,
        startPosition: orchidGroup.startPosition,
        endPosition: orchidGroup.endPosition,
        memo: keepFields.has("memo")
          ? orchidGroup.memo
          : values.memo.trim() || null,
      },
    }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!warningVisible) {
      setWarningVisible(true);
      return;
    }
    setPreviewItems(buildItems());
  }

  if (!first) return null;

  return (
    <MapSidePanel
      title="일괄 보정"
      description={
        <>
          <p className="font-semibold text-foreground">
            선택한 난 묶음 {orchidGroups.length}개
          </p>
          <p className="mt-0.5">
            개별값 유지를 선택한 항목은 각 난 묶음의 기존 값을 유지합니다.
            위치와 칸 배치는 바뀌지 않습니다.
          </p>
        </>
      }
      onClose={onCancel}
    >
      <form className="space-y-3" onSubmit={handleSubmit}>
        <KeepableField
          keeping={keepFields.has("varietyId")}
          label="품종"
          onToggle={() => toggleKeep("varietyId")}
        >
          <VarietySearchSelect
            labelHidden
            disabled={saving || keepFields.has("varietyId")}
            selectedVariety={selectedVariety}
            onSelect={(option) => {
              setSelectedVariety(option);
              setWarningVisible(false);
            }}
          />
        </KeepableField>

        <div className="grid grid-cols-2 gap-x-2 gap-y-3">
          <KeepableField
            keeping={keepFields.has("quantity")}
            label="수량"
            onToggle={() => toggleKeep("quantity")}
          >
            <TextField
              labelHidden
              disabled={keepFields.has("quantity")}
              label="수량"
              min={1}
              required
              type="number"
              value={values.quantity}
              onChange={(value) => updateValue("quantity", value)}
            />
          </KeepableField>
          <KeepableField
            keeping={keepFields.has("ageYear")}
            label="초기 년생"
            onToggle={() => toggleKeep("ageYear")}
          >
            <TextField
              labelHidden
              disabled={keepFields.has("ageYear")}
              label="초기 년생"
              min={0}
              type="number"
              value={values.ageYear}
              onChange={(value) => updateValue("ageYear", value)}
            />
          </KeepableField>
        </div>

        <div className="grid grid-cols-2 gap-x-2 gap-y-3">
          <KeepableSelect
            keeping={keepFields.has("potSize")}
            label="화분 크기"
            value={values.potSize}
            onChange={(value) => updateValue("potSize", value)}
            onToggle={() => toggleKeep("potSize")}
          >
            {!isStandardPotSize(values.potSize) ? (
              <option disabled value={values.potSize}>
                검수 필요: {values.potSize}
              </option>
            ) : null}
            {POT_SIZE_OPTIONS.map((option) => (
              <option key={option.value || "unspecified"} value={option.value}>
                {option.label}
              </option>
            ))}
          </KeepableSelect>
          <KeepableSelect
            keeping={keepFields.has("status")}
            label="상태"
            value={values.status}
            onChange={(value) => updateValue("status", value)}
            onToggle={() => toggleKeep("status")}
          >
            <option value="정상">정상</option>
            <option value="주의">주의</option>
            <option value="이상">이상</option>
            <option value="판매 가능">판매 가능</option>
          </KeepableSelect>
        </div>

        <KeepableSelect
          keeping={keepFields.has("placementType")}
          label="배치 규격"
          value={values.placementType}
          selectValue={resolvePlacementSelectValue(values.placementType)}
          onChange={(value) =>
            updateValue("placementType", value === "CUSTOM" ? "CUSTOM:" : value)
          }
          onToggle={() => toggleKeep("placementType")}
        >
          <option value="">선택</option>
          <option value="TRAY_12">12구 트레이</option>
          <option value="TRAY_15">15구 트레이</option>
          <option value="TRAY_20">20구 트레이</option>
          <option value="TRAY_24">24구 트레이</option>
          <option value="SINGLE_POT">단독 화분</option>
          <option value="HANGING">행잉</option>
          <option value="CUSTOM">기타</option>
        </KeepableSelect>

        {!keepFields.has("placementType") &&
        resolvePlacementSelectValue(values.placementType) === "CUSTOM" ? (
          <TextField
            label="기타 배치 규격명"
            required
            value={values.placementType.slice(7)}
            onChange={(value) =>
              updateValue("placementType", `CUSTOM:${value}`)
            }
          />
        ) : null}

        <KeepableField
          keeping={keepFields.has("memo")}
          label="메모"
          onToggle={() => toggleKeep("memo")}
        >
          <MemoField
            labelHidden
            disabled={keepFields.has("memo")}
            value={values.memo}
            onChange={(value) => updateValue("memo", value)}
          />
        </KeepableField>

        {warningVisible ? (
          <PanelWarning>
            보정은 작업 이력이 남지 않아 추후 문제가 될 수 있습니다. 그래도
            보정하시겠다면 다시 한번 저장을 눌러주세요.
          </PanelWarning>
        ) : null}
        <Button
          className="w-full"
          disabled={
            saving || (!keepFields.has("varietyId") && !selectedVariety)
          }
          type="submit"
        >
          보정 저장
        </Button>
      </form>

      {previewItems ? (
        <BulkCorrectionPreviewDialog
          items={previewItems}
          orchidGroups={orchidGroups}
          selectedVariety={selectedVariety}
          saving={saving}
          errorMessage={errorMessage}
          onCancel={() => setPreviewItems(null)}
          onConfirm={() => onSubmit(previewItems)}
        />
      ) : null}
    </MapSidePanel>
  );
}

function KeepableField({
  children,
  keeping,
  label,
  onToggle,
}: {
  children: ReactNode;
  keeping: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2 text-meta text-label">
        <span aria-hidden="true">{label}</span>
        <label className="flex items-center gap-1 whitespace-nowrap text-foreground-subtle">
          <input
            aria-label={`${label} 개별값 유지`}
            checked={keeping}
            className="accent-primary"
            onChange={onToggle}
            type="checkbox"
          />
          개별값 유지
        </label>
      </div>
      <div className={keeping ? "pointer-events-none" : ""}>{children}</div>
    </div>
  );
}

function KeepableSelect({
  children,
  keeping,
  label,
  onChange,
  onToggle,
  selectValue,
  value,
}: {
  children: ReactNode;
  keeping: boolean;
  label: string;
  onChange: (value: string) => void;
  onToggle: () => void;
  selectValue?: string;
  value: string;
}) {
  return (
    <KeepableField keeping={keeping} label={label} onToggle={onToggle}>
      <SelectField
        labelHidden
        disabled={keeping}
        label={label}
        value={selectValue ?? value}
        onChange={onChange}
      >
        {children}
      </SelectField>
    </KeepableField>
  );
}

function resolvePlacementSelectValue(value: string) {
  return value.startsWith("CUSTOM:") ? "CUSTOM" : value;
}

function allEqual(groups: OrchidGroup[], field: BulkField) {
  if (groups.length < 2) return true;
  return groups.every(
    (group) => valueFor(group, field) === valueFor(groups[0], field),
  );
}

function requireVarietyId(group: OrchidGroup) {
  if (group.varietyId == null) {
    throw new Error(`#${group.id} 난 묶음의 품종을 먼저 지정해주세요.`);
  }
  return group.varietyId;
}

function valueFor(group: OrchidGroup, field: BulkField) {
  return group[field];
}
