"use client";

import {
  useId,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import type {
  Material,
  MaterialPayload,
  Variety,
  VarietyPayload,
} from "../../model/types";
import { withParticle } from "@/shared/lib/koreanParticle";
import { findTakenName, namingNote } from "../../lib/varietyNaming";
import { ColorField } from "../common/ColorField";
import { PotSizeInput } from "../common/PotSizeInput";
import { VarietyCreatableFields } from "../common/VarietyCreatableFields";
import { Input } from "@/shared/ui/primitives/input";
import { NativeSelect } from "@/shared/ui/primitives/native-select";
import { Textarea } from "@/shared/ui/primitives/textarea";
import { DialogFrame } from "@/shared/ui/DialogFrame";
import { FormField } from "@/shared/ui/FormField";
import {
  CardFields,
  CardHint,
  CardLine,
  CardRow,
} from "@/shared/ui/CardFields";
import { Button } from "@/shared/ui/primitives/button";

type InventoryDialogProps =
  | {
      kind: "variety";
      open: boolean;
      varieties: Variety[];
      onClose: () => void;
      onSubmit: (values: VarietyPayload) => Promise<void>;
    }
  | {
      kind: "material";
      open: boolean;
      onClose: () => void;
      onSubmit: (values: MaterialPayload) => Promise<void>;
    };

export function InventoryDialog(props: InventoryDialogProps) {
  if (!props.open) return null;

  return props.kind === "variety" ? (
    <VarietyDialogForm
      varieties={props.varieties}
      onClose={props.onClose}
      onSubmit={props.onSubmit}
    />
  ) : (
    <MaterialDialogForm onClose={props.onClose} onSubmit={props.onSubmit} />
  );
}

/** The window of every form here. It stays open with the message when the save fails. */
function FormFrame({
  title,
  context,
  phoneBack,
  submitLabel = "등록",
  disabled = false,
  onClose,
  onSubmit,
  children,
}: {
  title: string;
  context?: string;
  phoneBack: string;
  submitLabel?: "등록" | "저장";
  disabled?: boolean;
  onClose: () => void;
  /** A message instead of a promise when the form is not ready. */
  onSubmit: () => Promise<void> | string;
  children: ReactNode;
}) {
  const formId = useId();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    const result = onSubmit();
    if (typeof result === "string") {
      setError(result);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await result;
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : `${submitLabel}하지 못했습니다.`,
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <DialogFrame
      title={title}
      context={context}
      width="max-w-2xl"
      phoneBack={phoneBack}
      form
      saving={saving}
      error={error}
      actions={
        <Button form={formId} type="submit" disabled={saving || disabled}>
          {saving ? `${submitLabel} 중` : submitLabel}
        </Button>
      }
      onClose={onClose}
    >
      <form
        id={formId}
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        {children}
      </form>
    </DialogFrame>
  );
}

function VarietyDialogForm({
  onClose,
  onSubmit,
  varieties,
}: {
  onClose: () => void;
  onSubmit: (values: VarietyPayload) => Promise<void>;
  varieties: Variety[];
}) {
  const [form, setForm] = useState<VarietyPayload>({
    genus: "",
    name: "",
    unnamed: false,
    alias: "",
    defaultPotSize: "",
    color: null,
    description: "",
    memo: "",
  });

  function submit() {
    const genus = form.genus.trim();
    const name = form.unnamed ? "" : form.name.trim();

    if (!genus || (!name && !form.unnamed)) {
      return form.unnamed
        ? "속을 입력해주세요."
        : "속과 품종명을 입력해주세요.";
    }
    return onSubmit({ ...form, genus, name });
  }

  return (
    <FormFrame
      title="새 품종 등록"
      phoneBack="품종 목록"
      onClose={onClose}
      onSubmit={submit}
    >
      <CardFields>
        <CardRow columns={2}>
          <VarietyCreatableFields
            genus={form.genus}
            name={form.name}
            unnamed={form.unnamed}
            varieties={varieties}
            onGenusChange={(value) =>
              setForm((current) => ({ ...current, genus: value }))
            }
            onNameChange={(value) =>
              setForm((current) => ({ ...current, name: value }))
            }
          />
        </CardRow>
        <CardRow>
          <CardLine as="label">
            <input
              type="checkbox"
              className="size-4 shrink-0 accent-primary max-lg:size-5"
              checked={form.unnamed}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  unnamed: event.target.checked,
                }))
              }
            />
            아직 이름이 없음 (번호 자동)
          </CardLine>
        </CardRow>
      </CardFields>
      <VarietyDetailFields form={form} setForm={setForm} />
    </FormFrame>
  );
}

function MaterialDialogForm({
  onClose,
  onSubmit,
}: {
  onClose: () => void;
  onSubmit: (values: MaterialPayload) => Promise<void>;
}) {
  const [form, setForm] = useState<MaterialPayload>({
    category: "자재",
    name: "",
    manufacturer: "",
    specification: "",
    stockQuantity: "",
    storageLocation: "",
    usage: "",
  });

  return (
    <FormFrame
      title="새 자재 등록"
      phoneBack="자재 목록"
      onClose={onClose}
      onSubmit={() => onSubmit(form)}
    >
      <MaterialFields form={form} setForm={setForm} />
    </FormFrame>
  );
}

/** The window of the detail's `수정`, filled with what is stored. */
export function VarietyEditDialog({
  variety,
  lookup,
  connectedGroupCount,
  onClose,
  onMerge,
  onSubmit,
}: {
  variety: Variety;
  /** Every active variety, to notice a name that is taken. */
  lookup: Variety[];
  connectedGroupCount: number;
  onClose: () => void;
  onMerge: (taken: Variety) => void;
  onSubmit: (values: VarietyPayload) => Promise<void>;
}) {
  const [form, setForm] = useState<VarietyPayload>({
    genus: variety.genus,
    name: variety.name,
    alias: variety.alias,
    defaultPotSize: variety.potSize,
    color: variety.color,
    description: variety.description,
    memo: variety.memo,
  });
  const nameTaken = findTakenName(variety, form, lookup);
  const named =
    variety.unnamed && form.name.trim() && form.name.trim() !== variety.name;

  return (
    <FormFrame
      title="품종 수정"
      context={variety.code}
      phoneBack={variety.name}
      submitLabel="저장"
      disabled={nameTaken != null}
      onClose={onClose}
      onSubmit={() => onSubmit(form)}
    >
      <div>
        <CardFields>
          <CardRow columns={2}>
            <FormField label="속" required>
              <Input
                required
                value={form.genus}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    genus: event.target.value,
                  }))
                }
              />
            </FormField>
            <FormField label="품종명" required>
              <Input
                required
                value={form.name}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
              />
            </FormField>
          </CardRow>
        </CardFields>
        {nameTaken ? (
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 rounded-sm bg-warning-soft px-3 py-2 text-sm text-warning">
            <p role="status" className="min-w-0 break-words">
              <strong className="block">
                {withParticle(nameTaken.name, "은/는")} 이미 있습니다.
              </strong>
              같은 꽃이면 합쳐 주세요.
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => onMerge(nameTaken)}
            >
              {withParticle(nameTaken.name, "와/과")} 합치기
            </Button>
          </div>
        ) : named ? (
          <CardHint>
            {namingNote(
              withParticle(variety.name, "은/는"),
              connectedGroupCount,
            )}
          </CardHint>
        ) : null}
      </div>
      <VarietyDetailFields form={form} setForm={setForm} />
    </FormFrame>
  );
}

/** The window of the detail's `수정`, filled with what is stored. */
export function MaterialEditDialog({
  material,
  onClose,
  onSubmit,
}: {
  material: Material;
  onClose: () => void;
  onSubmit: (values: MaterialPayload) => Promise<void>;
}) {
  const [form, setForm] = useState<MaterialPayload>({
    category: material.category,
    name: material.name,
    manufacturer: material.manufacturer,
    specification: material.specification,
    stockQuantity: material.stockQuantity,
    storageLocation: material.storageLocation,
    usage: material.usage,
  });

  return (
    <FormFrame
      title="자재 수정"
      context={material.code}
      phoneBack={material.name}
      submitLabel="저장"
      onClose={onClose}
      onSubmit={() => onSubmit(form)}
    >
      <MaterialFields form={form} setForm={setForm} />
    </FormFrame>
  );
}

type FieldsProps<T> = { form: T; setForm: Dispatch<SetStateAction<T>> };

/** Everything about a variety but its name. */
function VarietyDetailFields({ form, setForm }: FieldsProps<VarietyPayload>) {
  return (
    <>
      <CardFields>
        <CardRow columns={2}>
          <FormField label="별칭">
            <Input
              value={form.alias}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  alias: event.target.value,
                }))
              }
            />
          </FormField>
          <PotSizeInput
            label="기본 화분"
            value={form.defaultPotSize}
            onChange={(value) =>
              setForm((current) => ({ ...current, defaultPotSize: value }))
            }
          />
        </CardRow>
        <CardRow>
          <CardLine>
            <ColorField
              color={form.color}
              onChange={(color) =>
                setForm((current) => ({ ...current, color }))
              }
            />
          </CardLine>
        </CardRow>
      </CardFields>
      <CardFields>
        <CardRow>
          <FormField label="설명">
            <Textarea
              value={form.description}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  description: event.target.value,
                }))
              }
            />
          </FormField>
          <FormField label="메모">
            <Textarea
              value={form.memo}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  memo: event.target.value,
                }))
              }
            />
          </FormField>
        </CardRow>
      </CardFields>
    </>
  );
}

function MaterialFields({ form, setForm }: FieldsProps<MaterialPayload>) {
  return (
    <>
      <CardFields>
        <CardRow columns={2}>
          <FormField label="자재 종류">
            <NativeSelect
              value={form.category}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  category: event.target.value as MaterialPayload["category"],
                }))
              }
            >
              <option value="자재">자재</option>
              <option value="농약">농약</option>
              <option value="비료">비료</option>
            </NativeSelect>
          </FormField>
          <FormField label="자재명" required>
            <Input
              required
              value={form.name}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  name: event.target.value,
                }))
              }
            />
          </FormField>
          <FormField label="제조사">
            <Input
              value={form.manufacturer}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  manufacturer: event.target.value,
                }))
              }
            />
          </FormField>
          <FormField label="규격/용량">
            <Input
              value={form.specification}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  specification: event.target.value,
                }))
              }
            />
          </FormField>
        </CardRow>
      </CardFields>
      <CardFields>
        <CardRow columns={2}>
          <FormField label="현재 수량">
            <Input
              value={form.stockQuantity}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  stockQuantity: event.target.value,
                }))
              }
            />
          </FormField>
          <FormField label="보관 위치">
            <Input
              value={form.storageLocation}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  storageLocation: event.target.value,
                }))
              }
            />
          </FormField>
        </CardRow>
        <CardRow>
          <FormField label="사용 방법">
            <Textarea
              value={form.usage}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  usage: event.target.value,
                }))
              }
            />
          </FormField>
        </CardRow>
      </CardFields>
    </>
  );
}
