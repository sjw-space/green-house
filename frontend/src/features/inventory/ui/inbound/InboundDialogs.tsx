"use client";

import type { House } from "@/entities/farm/types";
import { PottingExecutionForm } from "@/entities/farm/ui/PottingExecutionForm";
import { createUuid } from "@/shared/lib/id";
import type { CSSObjectWithLabel, SingleValue } from "react-select";
import Select from "react-select";
import { useId, useRef, useState } from "react";
import { useRuntimeContext } from "@/shared/runtime/RuntimeContext";
import type {
  InboundPottingPayload,
  InboundRecord,
  InboundRecordPayload,
  InboundType,
  Variety,
} from "../../model/types";
import { INBOUND_TYPE_LABELS, toNumber } from "../../lib/inboundUi";

import { PotSizeInput } from "../common/PotSizeInput";
import { VarietyCreatableFields } from "../common/VarietyCreatableFields";
import {
  InboundPlacementField,
  type InboundPlacementSelection,
} from "./InboundPlacementPicker";
import { InboundPlacementTypeField } from "./InboundPlacementTypeField";
import { Input } from "@/shared/ui/primitives/input";
import { NativeSelect } from "@/shared/ui/primitives/native-select";
import { Textarea } from "@/shared/ui/primitives/textarea";
import { DialogFrame } from "@/shared/ui/DialogFrame";
import { FormField } from "@/shared/ui/FormField";
import {
  CardCell,
  CardFields,
  CardRow,
  SegmentedRadio,
} from "@/shared/ui/CardFields";
import { phoneFontSize } from "@/shared/ui/reactSelectPhoneFont";
import { menuAboveBars } from "@/shared/ui/reactSelectPhoneMenu";
import { Button } from "@/shared/ui/primitives/button";

export function InboundCreateDialog({
  open,
  saving,
  varieties,
  houses,
  onClose,
  onDiscard,
  onSubmit,
}: {
  open: boolean;
  saving: boolean;
  varieties: Variety[];
  houses: House[];
  onClose: () => void;
  onDiscard: () => void;
  onSubmit: (payload: InboundRecordPayload) => Promise<void>;
}) {
  const { businessDate } = useRuntimeContext();
  const formId = useId();
  const [inboundType, setInboundType] = useState<InboundType>("FLASK_SEEDLING");
  const [inboundDate, setInboundDate] = useState(businessDate);
  const [varietyMode, setVarietyMode] = useState<"existing" | "new">(
    "existing",
  );
  const [varietyId, setVarietyId] = useState(varieties[0]?.id ?? 0);
  const [newGenus, setNewGenus] = useState("");
  const [newName, setNewName] = useState("");
  const [newPotSize, setNewPotSize] = useState("");
  const [estimatedQuantity, setEstimatedQuantity] = useState("");
  const [actualQuantity, setActualQuantity] = useState("");
  const [tempLocation, setTempLocation] = useState("");
  const [pottingDueDate, setPottingDueDate] = useState("");
  const [potSize, setPotSize] = useState("");
  const [ageYear, setAgeYear] = useState("");
  const [placementType, setPlacementType] = useState("");
  const [placement, setPlacement] = useState<InboundPlacementSelection | null>(
    null,
  );
  const [worker, setWorker] = useState("");
  const [memo, setMemo] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  if (!open) return null;

  const flaskType = inboundType === "FLASK_SEEDLING";
  const selectedVariety =
    varieties.find((variety) => variety.id === varietyId) ??
    varieties[0] ??
    null;

  return (
    <DialogFrame
      title="새 입고 등록"
      width="max-w-3xl"
      phoneBack="입고 목록"
      form
      saving={saving}
      error={formError}
      actions={
        <Button form={formId} type="submit" disabled={saving}>
          {saving ? "저장 중" : "저장"}
        </Button>
      }
      onClose={onClose}
      onDiscard={onDiscard}
    >
      <form
        id={formId}
        onSubmit={(event) => {
          event.preventDefault();
          setFormError(null);
          if (!flaskType && !placement) {
            setFormError("배치 위치를 선택해주세요.");
            return;
          }
          const normalizedNewGenus = newGenus.trim();
          const normalizedNewName = newName.trim();

          if (
            varietyMode === "new" &&
            (!normalizedNewGenus || !normalizedNewName)
          ) {
            setFormError("새 품종의 속과 품종명을 입력해주세요.");
            return;
          }

          onSubmit({
            inboundDate,
            inboundType,
            varietyId:
              varietyMode === "existing" ? selectedVariety?.id : undefined,
            newVariety:
              varietyMode === "new"
                ? {
                    genus: normalizedNewGenus,
                    name: normalizedNewName,
                    defaultPotSize: newPotSize,
                    memo,
                  }
                : undefined,
            estimatedQuantity: toNumber(estimatedQuantity),
            tempLocation: tempLocation.trim() || undefined,
            pottingDueDate: pottingDueDate || undefined,
            placement:
              flaskType || !placement
                ? undefined
                : {
                    quantity: Number(actualQuantity),
                    potSize: potSize.trim() || undefined,
                    ageYear: toNumber(ageYear),
                    placementType: placementType.trim() || undefined,
                    bedZoneId: placement.bedZoneId,
                    startPosition: placement.startPosition,
                    endPosition: placement.endPosition,
                  },
            worker: worker.trim() || undefined,
            memo: memo.trim() || undefined,
          }).catch((cause: unknown) =>
            setFormError(
              cause instanceof Error
                ? cause.message
                : "입고를 등록하지 못했습니다.",
            ),
          );
        }}
      >
        <CardFields>
          <CardRow columns={2}>
            <FormField label="입고일" required>
              <Input
                required
                type="date"
                value={inboundDate}
                onChange={(event) => setInboundDate(event.target.value)}
              />
            </FormField>
            <FormField label="입고 유형">
              <NativeSelect
                value={inboundType}
                onChange={(event) =>
                  setInboundType(event.target.value as InboundType)
                }
              >
                {Object.entries(INBOUND_TYPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
          </CardRow>
        </CardFields>
        <CardFields>
          <CardRow columns={2}>
            <CardCell label="품종 선택">
              <SegmentedRadio
                label="품종 선택 방식"
                value={varietyMode}
                options={[
                  { value: "existing", label: "기존 품종" },
                  { value: "new", label: "새 품종" },
                ]}
                onChange={setVarietyMode}
              />
            </CardCell>
            {varietyMode === "existing" ? (
              <VarietySearchField
                selectedVariety={selectedVariety}
                varieties={varieties}
                onSelect={(variety) => setVarietyId(variety.id)}
              />
            ) : (
              <>
                <VarietyCreatableFields
                  genus={newGenus}
                  genusLabel="새 속"
                  name={newName}
                  nameLabel="새 품종명"
                  varieties={varieties}
                  onGenusChange={setNewGenus}
                  onNameChange={setNewName}
                />
                <PotSizeInput
                  label="기본 화분"
                  value={newPotSize}
                  onChange={setNewPotSize}
                />
              </>
            )}
          </CardRow>
        </CardFields>
        {flaskType ? (
          <CardFields>
            <CardRow columns={2}>
              <FormField label="예상 수량" required>
                <Input
                  required
                  type="number"
                  value={estimatedQuantity}
                  onChange={(event) => setEstimatedQuantity(event.target.value)}
                />
              </FormField>
              <FormField label="임시 위치">
                <Input
                  value={tempLocation}
                  onChange={(event) => setTempLocation(event.target.value)}
                />
              </FormField>
              <FormField label="포트 작업 예정일">
                <Input
                  type="date"
                  value={pottingDueDate}
                  onChange={(event) => setPottingDueDate(event.target.value)}
                />
              </FormField>
            </CardRow>
          </CardFields>
        ) : (
          <CardFields>
            <CardRow columns={2}>
              <FormField label="실제 수량" required>
                <Input
                  required
                  type="number"
                  value={actualQuantity}
                  onChange={(event) => setActualQuantity(event.target.value)}
                />
              </FormField>
              <PotSizeInput
                label="화분 크기"
                value={potSize}
                onChange={setPotSize}
              />
              <FormField label="초기 년생">
                <Input
                  type="number"
                  value={ageYear}
                  onChange={(event) => setAgeYear(event.target.value)}
                />
              </FormField>
            </CardRow>
            <CardRow>
              <InboundPlacementField
                houses={houses}
                value={placement}
                onChange={(nextPlacement) => {
                  setPlacement(nextPlacement);
                  setPlacementType("");
                }}
              />
            </CardRow>
            <CardRow columns={2}>
              <InboundPlacementTypeField
                value={placementType}
                onChange={setPlacementType}
              />
            </CardRow>
          </CardFields>
        )}
        <CardFields>
          <CardRow>
            <FormField label="작업자">
              <Input
                value={worker}
                onChange={(event) => setWorker(event.target.value)}
              />
            </FormField>
            <FormField label="메모">
              <Textarea
                value={memo}
                onChange={(event) => setMemo(event.target.value)}
              />
            </FormField>
          </CardRow>
        </CardFields>
      </form>
    </DialogFrame>
  );
}

type VarietySelectOption = {
  label: string;
  value: number;
  variety: Variety;
};

function VarietySearchField({
  selectedVariety,
  varieties,
  onSelect,
}: {
  selectedVariety: Variety | null;
  varieties: Variety[];
  onSelect: (variety: Variety) => void;
}) {
  const options = varieties.map(toVarietyOption);
  const selectedOption = selectedVariety
    ? toVarietyOption(selectedVariety)
    : null;

  function handleChange(option: SingleValue<VarietySelectOption>) {
    if (!option) {
      return;
    }
    onSelect(option.variety);
  }

  return (
    <FormField label="품종">
      <Select<VarietySelectOption, false>
        isClearable={false}
        menuPosition="fixed"
        noOptionsMessage={() => "검색 결과가 없습니다."}
        options={options}
        placeholder="품종명 또는 속명 검색"
        styles={selectStyles}
        value={selectedOption}
        onChange={handleChange}
      />
    </FormField>
  );
}

function toVarietyOption(variety: Variety): VarietySelectOption {
  return {
    label: `${variety.name} ${variety.genus}`,
    value: variety.id,
    variety,
  };
}

const selectStyles = {
  ...menuAboveBars,
  control: (base: CSSObjectWithLabel, state: { isFocused: boolean }) => ({
    ...base,
    minHeight: 38,
    borderRadius: 6,
    borderColor: state.isFocused ? "var(--primary)" : "var(--input)",
    boxShadow: state.isFocused ? "0 0 0 1px var(--primary)" : "none",
    "&:hover": {
      borderColor: state.isFocused ? "var(--primary)" : "var(--input)",
    },
  }),
  valueContainer: (base: CSSObjectWithLabel) => ({
    ...base,
    padding: "0 10px",
  }),
  placeholder: (base: CSSObjectWithLabel) => ({
    ...base,
    color: "var(--muted-foreground)",
    fontSize: 14,
    ...phoneFontSize,
  }),
  input: (base: CSSObjectWithLabel) => ({
    ...base,
    fontSize: 14,
    ...phoneFontSize,
  }),
  singleValue: (base: CSSObjectWithLabel) => ({
    ...base,
    color: "var(--foreground)",
    fontSize: 14,
    fontWeight: 600,
    ...phoneFontSize,
  }),
  menu: (base: CSSObjectWithLabel) => ({
    ...base,
    borderRadius: 8,
    overflow: "hidden",
    zIndex: 40,
  }),
  option: (
    base: CSSObjectWithLabel,
    state: { isSelected: boolean; isFocused: boolean },
  ) => ({
    ...base,
    backgroundColor: state.isSelected
      ? "var(--accent)"
      : state.isFocused
        ? "var(--panel)"
        : "white",
    color: "var(--foreground)",
    padding: "8px 12px",
  }),
} satisfies Record<string, unknown>;

export function InboundPottingDialog({
  open,
  record,
  houses,
  onClose,
  onDiscard,
  onSubmit,
}: {
  open: boolean;
  record: InboundRecord | null;
  houses: House[];
  onClose: () => void;
  onDiscard: () => void;
  onSubmit: (payload: InboundPottingPayload) => Promise<void>;
}) {
  const requestKey = useRef(createUuid());
  if (!open || !record) return null;

  return (
    <PottingExecutionForm
      houses={houses}
      initialActualQuantity={record.estimatedQuantity}
      initialAgeYear={null}
      initialPotSize={null}
      initialWorker={record.worker}
      dialog={{
        title: "포트 작업 즉시 실행",
        subject: record.varietyName,
        phoneBack: "입고 상세",
        note: "작업 관리에 자동으로 기록되고 결과 난 묶음이 생깁니다.",
        submitLabel: "작업 실행 및 완료",
        onClose,
        onDiscard,
      }}
      onSubmit={(values) =>
        onSubmit({
          ...values,
          idempotencyKey: requestKey.current,
        })
      }
    />
  );
}

export function CancelDialog({
  open,
  saving,
  title,
  description,
  onClose,
  onDiscard,
  onSubmit,
}: {
  open: boolean;
  saving: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  onDiscard: () => void;
  onSubmit: (memo: string) => Promise<void>;
}) {
  const formId = useId();
  const [memo, setMemo] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  return (
    <DialogFrame
      title={title}
      context={description}
      width="max-w-lg"
      form
      saving={saving}
      error={error}
      closeLabel="닫기"
      actions={
        <Button
          variant="destructive-outline"
          form={formId}
          type="submit"
          disabled={saving}
        >
          {saving ? "취소 중" : "취소 확정"}
        </Button>
      }
      onClose={onClose}
      onDiscard={onDiscard}
    >
      <form
        id={formId}
        onSubmit={(event) => {
          event.preventDefault();
          setError(null);
          onSubmit(memo).catch((cause: unknown) =>
            setError(
              cause instanceof Error ? cause.message : "취소하지 못했습니다.",
            ),
          );
        }}
      >
        <CardFields>
          <CardRow>
            <FormField label="사유" required>
              <Textarea
                required
                value={memo}
                onChange={(event) => setMemo(event.target.value)}
              />
            </FormField>
          </CardRow>
        </CardFields>
      </form>
    </DialogFrame>
  );
}
